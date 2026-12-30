import { Hono } from "hono";
import { requireAuth, requirePerm } from "./auth";
import { getOrderExchanges } from "./exchanges";
import { getOrderDelivery, syncLegacyOrderFulfill } from "./deliveries";
import {
  ApiError,
  AppEnv,
  addMinutesIso,
  addMonthsIso,
  asInt,
  audit,
  getOpenCashSession,
  newId,
  normalizeCode,
  notify,
  nowIso,
  optionalText,
  randomHex,
  readJsonBody,
  requireText,
} from "./util";

const SELECTION_HOLD_MINUTES = 15;
const RESERVATION_HOLD_MINUTES = 24 * 60;
const RESERVATION_DEPOSIT_PERCENT = 60;
const REWARD_AMOUNT_THRESHOLD = 300;
const REWARD_GARMENT_THRESHOLD = 10;

const ADMIN_ROLES = new Set(["owner", "superadmin", "admin_general"]);

type Db = D1Database;

async function countActiveClubTickets(db: Db, memberId: string): Promise<number> {
  const row = await db.prepare(`SELECT count(*) AS n FROM club_tickets WHERE member_id = ? AND status = 'active'`).bind(memberId).first<any>();
  return Number(row?.n ?? 0);
}

function graceMonthsForTickets(count: number): number {
  if (count <= 1) return 1;
  if (count === 2) return 2;
  return 3;
}

async function refreshActiveTicketExpiry(db: Db, memberId: string): Promise<void> {
  const count = await countActiveClubTickets(db, memberId);
  if (count <= 0) return;
  const months = graceMonthsForTickets(count);
  const expiresAt = addMonthsIso(months);
  await db.prepare(`UPDATE club_tickets SET expires_at = ? WHERE member_id = ? AND status = 'active'`).bind(expiresAt, memberId).run();
}

async function ensureClubMember(db: Db, customerId: string): Promise<any> {
  const existing = await db.prepare(`SELECT * FROM club_members WHERE customer_id = ?`).bind(customerId).first<any>();
  if (existing) return existing;
  const id = newId("clb");
  let publicCode = `MIO-${randomHex(4).toUpperCase()}`;
  for (let i = 0; i < 5; i++) {
    const dup = await db.prepare(`SELECT id FROM club_members WHERE public_code = ?`).bind(publicCode).first();
    if (!dup) break;
    publicCode = `MIO-${randomHex(4).toUpperCase()}`;
  }
  await db.prepare(`INSERT INTO club_members (id, customer_id, public_code, status, joined_at, created_at) VALUES (?, ?, ?, 'active', ?, ?)`)
    .bind(id, customerId, publicCode, nowIso(), nowIso())
    .run();
  return db.prepare(`SELECT * FROM club_members WHERE id = ?`).bind(id).first<any>();
}

async function createCoupon(db: Db, customerId: string, amountBob: number, sourceReservationId: string | null, notes: string): Promise<any> {
  const id = newId("cpn");
  const code = `CP-${randomHex(4).toUpperCase()}`;
  const now = nowIso();
  await db.prepare(
    `INSERT INTO coupons (id, code, customer_id, source_reservation_id, original_amount_bob, remaining_amount_bob, status, created_at, notes)
     VALUES (?, ?, ?, ?, ?, ?, 'active', ?, ?)`,
  )
    .bind(id, code, customerId, sourceReservationId, amountBob, amountBob, now, notes)
    .run();
  return db.prepare(`SELECT * FROM coupons WHERE id = ?`).bind(id).first<any>();
}

async function restoreOrderStock(db: Db, orderId: string, movementType: "SALE_CANCEL" | "RESERVE_RELEASE", actorUserId: string | null, reason: string): Promise<void> {
  const items = await db.prepare(`SELECT * FROM order_items WHERE order_id = ?`).bind(orderId).all<any>();
  const now = nowIso();
  for (const item of items.results ?? []) {
    const v = await db.prepare(`SELECT * FROM product_variants WHERE id = ?`).bind(item.variant_id).first<any>();
    if (!v) continue;
    const previous = Number(v.stock_qty);
    const newStock = previous + Number(item.quantity);
    await db.prepare(`UPDATE product_variants SET stock_qty = ?, updated_at = ? WHERE id = ?`).bind(newStock, now, item.variant_id).run();
    await db.prepare(
      `INSERT INTO inventory_movements (id, variant_id, movement_type, quantity, signed_quantity, previous_stock, new_stock, reason, reference_type, reference_id, actor_user_id, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'order', ?, ?, ?)`,
    )
      .bind(newId("mov"), item.variant_id, movementType, Number(item.quantity), Number(item.quantity), previous, newStock, reason, orderId, actorUserId, now)
      .run();
  }
}

async function restoreOrderCoupon(db: Db, order: any): Promise<void> {
  if (!order.coupon_id) return;
  await db.prepare(`UPDATE coupons SET status = 'active', used_at = NULL, remaining_amount_bob = original_amount_bob WHERE id = ? AND status = 'used'`)
    .bind(order.coupon_id)
    .run();
}

async function finalizePaidOrder(db: Db, order: any, actorUserId: string | null): Promise<void> {
  const already = await db.prepare(
    `SELECT (SELECT count(*) FROM club_tickets WHERE order_id = ?) + (SELECT count(*) FROM club_rewards WHERE order_id = ?) AS n`,
  )
    .bind(order.id, order.id)
    .first<any>();
  if (Number(already?.n ?? 0) > 0) return;
  const member = await ensureClubMember(db, order.customer_id);
  if (!member) return;
  const stats = await db.prepare(
    `SELECT c.code AS category_code, oi.quantity
     FROM order_items oi
     JOIN products p ON p.id = oi.product_id
     JOIN categories c ON c.id = p.category_id
     WHERE oi.order_id = ?`,
  )
    .bind(order.id)
    .all<any>();
  const items = stats.results ?? [];
  const garmentQty = items
    .filter((i: any) => i.category_code === "ropa_seleccionada" || i.category_code === "ropa_nueva")
    .reduce((sum: number, i: any) => sum + Number(i.quantity), 0);
  const now = nowIso();
  if (Number(order.total_bob) >= REWARD_AMOUNT_THRESHOLD || garmentQty >= REWARD_GARMENT_THRESHOLD) {
    const reason = garmentQty >= REWARD_GARMENT_THRESHOLD
      ? `${garmentQty} prendas en una misma compra`
      : `Compra de Bs ${order.total_bob} (>= Bs ${REWARD_AMOUNT_THRESHOLD})`;
    await db.prepare(
      `INSERT INTO club_rewards (id, member_id, order_id, reward_type, description, value_bob, created_at, created_by_user_id)
       VALUES (?, ?, ?, 'free_item_30bs', ?, 30, ?, ?)`,
    )
      .bind(newId("rwd"), member.id, order.id, `Premio inmediato: prenda o peluche de hasta Bs 30 (${reason})`, now, actorUserId)
      .run();
    await notify(db, "club_reward", "Premio MIO MIO CLUB otorgado", `Compra ${order.order_number}: premio inmediato por ${reason}.`, {
      severity: "info",
      entity_type: "orders",
      entity_id: order.id,
    });
  } else {
    const ticketId = newId("tkt");
    await db.prepare(
      `INSERT INTO club_tickets (id, member_id, order_id, source, status, earned_at, notes)
       VALUES (?, ?, ?, 'purchase', 'active', ?, ?)`,
    )
      .bind(ticketId, member.id, order.id, now, `Ticket por compra ${order.order_number}`)
      .run();
    await refreshActiveTicketExpiry(db, member.id);
    await notify(db, "club_ticket", "Ticket MIO MIO CLUB generado", `Compra ${order.order_number}: se genero un ticket para el miembro ${member.public_code}.`, {
      severity: "info",
      entity_type: "orders",
      entity_id: order.id,
    });
  }
}

async function recalcOrderAfterPayment(db: Db, orderId: string, actorUserId: string | null): Promise<any> {
  const order = await db.prepare(`SELECT * FROM orders WHERE id = ?`).bind(orderId).first<any>();
  if (!order) throw new ApiError(404, "Orden no encontrada");
  const sums = await db.prepare(
    `SELECT
       COALESCE(SUM(CASE WHEN status = 'verified' THEN amount_bob ELSE 0 END), 0) AS verified,
       COALESCE(SUM(CASE WHEN status = 'received' THEN amount_bob ELSE 0 END), 0) AS pending
     FROM payments WHERE order_id = ?`,
  )
    .bind(orderId)
    .first<any>();
  const verified = Number(sums?.verified ?? 0);
  const pending = Number(sums?.pending ?? 0);
  const total = Number(order.total_bob);
  const now = nowIso();
  let nextStatus = order.status;
  let expiresAt = order.expires_at;
  if (verified >= total) {
    nextStatus = "paid";
    expiresAt = null;
  } else if (order.hold_type === "reservation" && verified >= Math.ceil((total * RESERVATION_DEPOSIT_PERCENT) / 100)) {
    nextStatus = "reserved";
    const existingReservation = await db.prepare(`SELECT * FROM reservations WHERE order_id = ?`).bind(orderId).first<any>();
    const reservationExpiry = existingReservation?.expires_at ?? addMinutesIso(RESERVATION_HOLD_MINUTES);
    expiresAt = reservationExpiry;
    if (existingReservation) {
      await db.prepare(`UPDATE reservations SET deposit_paid_bob = ?, updated_at = ? WHERE id = ?`).bind(verified, now, existingReservation.id).run();
    } else {
      await db.prepare(
        `INSERT INTO reservations (id, order_id, status, deposit_min_bob, deposit_paid_bob, expires_at, created_at, updated_at)
         VALUES (?, ?, 'active', ?, ?, ?, ?, ?)`,
      )
        .bind(newId("rsv"), orderId, Math.ceil((total * RESERVATION_DEPOSIT_PERCENT) / 100), verified, reservationExpiry, now, now)
        .run();
      await notify(db, "reservation_created", "Reserva confirmada", `Orden ${order.order_number} reservada por 24 horas con anticipo verificado de Bs ${verified}.`, {
        severity: "important",
        entity_type: "orders",
        entity_id: orderId,
      });
    }
  } else {
    nextStatus = verified > 0 || pending > 0 ? "partially_paid" : "pending_payment";
  }
  await db.prepare(
    `UPDATE orders SET status = ?, amount_paid_verified_bob = ?, amount_pending_bob = ?, expires_at = ?, updated_at = ? WHERE id = ?`,
  )
    .bind(nextStatus, verified, pending, expiresAt, now, orderId)
    .run();
  if (nextStatus === "paid") {
    const reservation = await db.prepare(`SELECT * FROM reservations WHERE order_id = ?`).bind(orderId).first<any>();
    if (reservation && reservation.status === "active") {
      await db.prepare(`UPDATE reservations SET status = 'fulfilled', resolved_at = ?, deposit_paid_bob = ?, updated_at = ? WHERE id = ?`)
        .bind(now, verified, now, reservation.id)
        .run();
    }
    try {
      await finalizePaidOrder(db, { ...order, status: "paid" }, actorUserId);
    } catch (err) {
      console.error("finalize_paid_order_failed", orderId, err);
    }
  }
  return db.prepare(`SELECT * FROM orders WHERE id = ?`).bind(orderId).first<any>();
}

export async function processExpirations(db: Db): Promise<{ cancelled: number; expiredReservations: number; expiredTickets: number }> {
  const now = nowIso();
  let cancelled = 0;
  let expiredReservations = 0;
  let expiredTickets = 0;

  const staleSelections = await db.prepare(
    `SELECT * FROM orders WHERE status IN ('draft','pending_payment','partially_paid') AND expires_at IS NOT NULL AND expires_at <= ? LIMIT 50`,
  ).bind(now).all<any>();
  for (const order of staleSelections.results ?? []) {
    const res = await db.prepare(`SELECT id FROM reservations WHERE order_id = ? AND status = 'active'`).bind(order.id).first();
    if (res) continue;
    await restoreOrderStock(db, order.id, "SALE_CANCEL", null, "Liberacion automatica: 15 minutos sin pago");
    await db.prepare(`UPDATE payments SET status = 'rejected', notes = COALESCE(notes, '') || ' [rechazado por expiracion]' WHERE order_id = ? AND status = 'received'`).bind(order.id).run();
    let coupon = null;
    if (Number(order.amount_paid_verified_bob) > 0) {
      coupon = await createCoupon(db, order.customer_id, Number(order.amount_paid_verified_bob), null, `Saldo de orden expirada ${order.order_number}`);
    }
    await restoreOrderCoupon(db, order);
    await db.prepare(`UPDATE orders SET status = 'cancelled', cancelled_at = ?, cancellation_reason = ?, updated_at = ? WHERE id = ?`)
      .bind(now, "Expiracion automatica: seleccion sin pago (15 min)", now, order.id)
      .run();
    await notify(db, "order_expired", "Seleccion liberada por inactividad", `La orden ${order.order_number} fue liberada tras 15 minutos sin pago.${coupon ? ` Saldo convertido en cupon ${coupon.code}.` : ""}`, {
      severity: "warning",
      entity_type: "orders",
      entity_id: order.id,
    });
    await audit(db, null, "order.expire_selection", "orders", order.id, { after: { status: "cancelled", coupon_code: coupon?.code ?? null } });
    cancelled++;
  }

  const staleReservations = await db.prepare(
    `SELECT * FROM reservations WHERE status = 'active' AND expires_at <= ? LIMIT 50`,
  ).bind(now).all<any>();
  for (const reservation of staleReservations.results ?? []) {
    const order = await db.prepare(`SELECT * FROM orders WHERE id = ?`).bind(reservation.order_id).first<any>();
    if (!order) continue;
    await restoreOrderStock(db, order.id, "RESERVE_RELEASE", null, "Reserva incumplida: liberacion de stock");
    let coupon = null;
    const deposit = Number(reservation.deposit_paid_bob) > 0 ? Number(reservation.deposit_paid_bob) : Number(order.amount_paid_verified_bob);
    if (deposit > 0) {
      coupon = await createCoupon(db, order.customer_id, deposit, reservation.id, `Reserva incumplida ${order.order_number}`);
    }
    await restoreOrderCoupon(db, order);
    await db.prepare(`UPDATE reservations SET status = 'expired', expired_at = ?, coupon_id = ?, updated_at = ? WHERE id = ?`)
      .bind(now, coupon?.id ?? null, now, reservation.id)
      .run();
    await db.prepare(`UPDATE payments SET status = 'rejected', notes = COALESCE(notes, '') || ' [rechazado por reserva expirada]' WHERE order_id = ? AND status = 'received'`)
      .bind(order.id)
      .run();
    await db.prepare(`UPDATE orders SET status = 'expired', cancelled_at = ?, cancellation_reason = ?, updated_at = ? WHERE id = ?`)
      .bind(now, "Reserva incumplida: expirada a las 24 horas", now, order.id)
      .run();
    await notify(db, "reservation_expired", "Reserva expirada", `La reserva de la orden ${order.order_number} expiro.${coupon ? ` Anticipo convertido en cupon ${coupon.code} por Bs ${deposit}.` : ""}`, {
      severity: "warning",
      entity_type: "orders",
      entity_id: order.id,
    });
    await audit(db, null, "reservation.expire", "reservations", reservation.id, { after: { status: "expired", coupon_code: coupon?.code ?? null } });
    expiredReservations++;
  }

  const ticketRes = await db.prepare(`UPDATE club_tickets SET status = 'expired' WHERE status = 'active' AND expires_at IS NOT NULL AND expires_at <= ?`).bind(now).run();
  expiredTickets = Number((ticketRes as any)?.meta?.changes ?? 0);
  if (expiredTickets > 0) {
    await notify(db, "club_ticket_expired", "Tickets expirados", `${expiredTickets} ticket(s) del club expiraron por inactividad.`, { severity: "info" });
  }
  return { cancelled, expiredReservations, expiredTickets };
}

export const salesRoutes = new Hono<AppEnv>();
salesRoutes.use("/orders", requireAuth);
salesRoutes.use("/orders/*", requireAuth);
salesRoutes.use("/payments/*", requireAuth);
salesRoutes.use("/coupons", requireAuth);
salesRoutes.use("/expirations/*", requireAuth);

salesRoutes.post("/orders", requirePerm("sales.write"), async (c) => {
  await processExpirations(c.env.DB);
  const body = await readJsonBody(c.req.raw);
  const customerId = requireText(body.customer_id, "customer_id", 80);
  const customer = await c.env.DB.prepare(`SELECT * FROM customers WHERE id = ? AND deleted_at IS NULL`).bind(customerId).first<any>();
  if (!customer) throw new ApiError(404, "Cliente no encontrado");
  if (customer.status !== "active") throw new ApiError(400, "Cliente no activo");
  const rawItems = Array.isArray(body.items) ? body.items : [];
  if (rawItems.length === 0) throw new ApiError(400, "Debe incluir al menos un producto");
  const holdType = body.hold_type === "reservation" ? "reservation" : "selection";
  const channel = ["in_store", "whatsapp", "portal"].includes(body.channel) ? body.channel : "in_store";
  const notes = optionalText(body.notes, 500);

  type ItemLine = { variant: any; product: any; quantity: number; unit_price_bob: number; line_total_bob: number };
  const lines: ItemLine[] = [];
  let subtotal = 0;
  for (const raw of rawItems) {
    const variantId = requireText(raw.variant_id, "variant_id", 80);
    const quantity = asInt(raw.quantity, "quantity", { min: 1, max: 10000 });
    const variant = await c.env.DB.prepare(`SELECT * FROM product_variants WHERE id = ?`).bind(variantId).first<any>();
    if (!variant) throw new ApiError(404, `Variante no encontrada: ${variantId}`);
    if (!variant.active) throw new ApiError(400, "Variante inactiva");
    const product = await c.env.DB.prepare(`SELECT * FROM products WHERE id = ?`).bind(variant.product_id).first<any>();
    if (!product || product.status !== "active") throw new ApiError(400, "Producto no disponible");
    if (Number(variant.stock_qty) < quantity) {
      throw new ApiError(400, `Stock insuficiente para ${product.name} (${variant.variant_code}): disponible ${variant.stock_qty}`);
    }
    const unit = Number(product.price_bob);
    const lineTotal = unit * quantity;
    subtotal += lineTotal;
    lines.push({ variant, product, quantity, unit_price_bob: unit, line_total_bob: lineTotal });
  }

  let discount = 0;
  let coupon: any = null;
  if (body.coupon_code) {
    const code = normalizeCode(body.coupon_code);
    coupon = await c.env.DB.prepare(`SELECT * FROM coupons WHERE code = ?`).bind(code).first<any>();
    if (!coupon || coupon.customer_id !== customerId) throw new ApiError(400, "Cupon invalido para este cliente");
    if (coupon.status !== "active") throw new ApiError(400, "Cupon no activo");
    if (coupon.expires_at && coupon.expires_at <= nowIso()) throw new ApiError(400, "Cupon expirado");
    if (subtotal < Number(coupon.original_amount_bob)) {
      throw new ApiError(400, `El cupon requiere una compra de igual o mayor valor (Bs ${coupon.original_amount_bob})`);
    }
    discount = Math.min(Number(coupon.remaining_amount_bob), subtotal);
  }
  const total = subtotal - discount;
  const now = nowIso();
  const counter = await c.env.DB.prepare(
    `UPDATE counters SET value = value + 1 WHERE name = 'order_number' RETURNING value`,
  ).first<any>();
  const orderNumber = `MIO-${String(counter?.value ?? Date.now()).padStart(6, "0")}`;
  const orderId = newId("ord");
  const expiresAt = addMinutesIso(SELECTION_HOLD_MINUTES);
  await c.env.DB.prepare(
    `INSERT INTO orders (id, order_number, customer_id, status, channel, subtotal_bob, discount_bob, total_bob,
       amount_paid_verified_bob, amount_pending_bob, notes, created_by_user_id, hold_type, expires_at, coupon_id, created_at, updated_at)
     VALUES (?, ?, ?, 'pending_payment', ?, ?, ?, ?, 0, 0, ?, ?, ?, ?, ?, ?, ?)`,
  )
    .bind(orderId, orderNumber, customerId, channel, subtotal, discount, total, notes, c.get("user").id, holdType, expiresAt, coupon?.id ?? null, now, now)
    .run();

  const deducted: { variantId: string; quantity: number }[] = [];
  try {
    for (const line of lines) {
      const updated = await c.env.DB.prepare(
        `UPDATE product_variants SET stock_qty = stock_qty - ?, updated_at = ? WHERE id = ? AND stock_qty >= ? RETURNING stock_qty`,
      )
        .bind(line.quantity, now, line.variant.id, line.quantity)
        .first<any>();
      if (!updated) throw new ApiError(400, `Stock insuficiente para ${line.product.name}`);
      deducted.push({ variantId: line.variant.id, quantity: line.quantity });
      const newStock = Number(updated.stock_qty);
      const previous = newStock + line.quantity;
      await c.env.DB.prepare(
        `INSERT INTO inventory_movements (id, variant_id, movement_type, quantity, signed_quantity, previous_stock, new_stock, reason, reference_type, reference_id, actor_user_id, created_at)
         VALUES (?, ?, 'SALE', ?, ?, ?, ?, ?, 'order', ?, ?, ?)`,
      )
        .bind(newId("mov"), line.variant.id, line.quantity, -line.quantity, previous, newStock, `Venta ${orderNumber}`, orderId, c.get("user").id, now)
        .run();
      await c.env.DB.prepare(
        `INSERT INTO order_items (id, order_id, product_id, variant_id, product_name_snapshot, variant_label_snapshot, unit_price_bob, quantity, line_total_bob)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
        .bind(
          newId("oit"), orderId, line.product.id, line.variant.id, line.product.name,
          [line.variant.size_label, line.variant.color, line.variant.variant_code].filter(Boolean).join(" / "),
          line.unit_price_bob, line.quantity, line.line_total_bob,
        )
        .run();
    }
    if (coupon) {
      await c.env.DB.prepare(`UPDATE coupons SET status = 'used', used_at = ?, remaining_amount_bob = ? WHERE id = ?`)
        .bind(now, Number(coupon.remaining_amount_bob) - discount, coupon.id)
        .run();
    }
  } catch (err) {
    for (const d of deducted) {
      await c.env.DB.prepare(`UPDATE product_variants SET stock_qty = stock_qty + ?, updated_at = ? WHERE id = ?`).bind(d.quantity, now, d.variantId).run();
      await c.env.DB.prepare(`DELETE FROM inventory_movements WHERE reference_type = 'order' AND reference_id = ? AND variant_id = ?`).bind(orderId, d.variantId).run();
    }
    await c.env.DB.prepare(`DELETE FROM order_items WHERE order_id = ?`).bind(orderId).run();
    await c.env.DB.prepare(`DELETE FROM orders WHERE id = ?`).bind(orderId).run();
    throw err;
  }

  if (body.payment && typeof body.payment === "object") {
    const method = String(body.payment.method ?? "");
    if (!["cash", "qr"].includes(method)) throw new ApiError(400, "Metodo de pago invalido (cash|qr)");
    const amount = asInt(body.payment.amount_bob, "payment.amount_bob", { min: 1 });
    if (amount > total) throw new ApiError(400, "El pago excede el total de la orden");
    await c.env.DB.prepare(
      `INSERT INTO payments (id, order_id, method, amount_bob, status, is_verified, reference_code, notes, created_by_user_id, created_at)
       VALUES (?, ?, ?, ?, 'received', 0, ?, ?, ?, ?)`,
    )
      .bind(newId("pay"), orderId, method, amount, optionalText(body.payment.reference_code, 120), optionalText(body.payment.notes, 300), c.get("user").id, now)
      .run();
    await c.env.DB.prepare(`UPDATE orders SET amount_pending_bob = ?, updated_at = ? WHERE id = ?`).bind(amount, now, orderId).run();
    await notify(c.env.DB, "payment_received", "Pago recibido pendiente de verificacion", `Orden ${orderNumber}: ${method === "cash" ? "Efectivo" : "QR"} Bs ${amount} pendiente de verificacion.`, {
      severity: "important",
      entity_type: "orders",
      entity_id: orderId,
    });
  }

  await audit(c.env.DB, c.get("user").id, "order.create", "orders", orderId, {
    after: { order_number: orderNumber, customer_id: customerId, total, hold_type: holdType },
  });
  const order = await c.env.DB.prepare(`SELECT * FROM orders WHERE id = ?`).bind(orderId).first<any>();
  const items = await c.env.DB.prepare(`SELECT * FROM order_items WHERE order_id = ?`).bind(orderId).all();
  const payments = await c.env.DB.prepare(`SELECT * FROM payments WHERE order_id = ?`).bind(orderId).all();
  return c.json({ ok: true, order, items: items.results ?? [], payments: payments.results ?? [] }, 201);
});

salesRoutes.get("/orders", requirePerm("sales.read"), async (c) => {
  await processExpirations(c.env.DB);
  const status = String(c.req.query("status") ?? "").trim();
  const q = String(c.req.query("q") ?? "").trim();
  const from = String(c.req.query("from") ?? "").trim();
  const to = String(c.req.query("to") ?? "").trim();
  const clauses: string[] = ["1 = 1"];
  const params: any[] = [];
  if (status) { clauses.push("o.status = ?"); params.push(status); }
  if (q) {
    clauses.push("(o.order_number LIKE ? OR c.ci LIKE ? OR c.first_name LIKE ? OR c.last_name LIKE ? OR c.phone LIKE ?)");
    const like = `%${q}%`;
    params.push(like, like, like, like, like);
  }
  if (from) { clauses.push("o.created_at >= ?"); params.push(from); }
  if (to) { clauses.push("o.created_at <= ?"); params.push(to.includes("T") ? to : `${to}T23:59:59.999Z`); }
  const rows = await c.env.DB.prepare(
    `SELECT o.*, c.ci AS customer_ci, c.first_name AS customer_first_name, c.last_name AS customer_last_name, c.phone AS customer_phone
     FROM orders o JOIN customers c ON c.id = o.customer_id
     WHERE ${clauses.join(" AND ")} ORDER BY o.created_at DESC LIMIT 200`,
  )
    .bind(...params)
    .all();
  return c.json({ orders: rows.results ?? [] });
});

export async function loadOrderDetail(db: Db, id: string, customerId?: string) {
  const params: any[] = [id];
  let customerClause = "";
  if (customerId) {
    customerClause = " AND o.customer_id = ?";
    params.push(customerId);
  }
  const order = await db.prepare(
    `SELECT o.*, c.ci AS customer_ci, c.first_name AS customer_first_name, c.last_name AS customer_last_name,
            c.phone AS customer_phone, c.email AS customer_email,
            NULLIF(TRIM(COALESCE(u.first_name, '') || ' ' || COALESCE(u.last_name, '')), '') AS created_by_name
     FROM orders o
     JOIN customers c ON c.id = o.customer_id
     LEFT JOIN users u ON u.id = o.created_by_user_id
     WHERE o.id = ?${customerClause}`,
  )
    .bind(...params)
    .first<any>();
  if (!order) return null;
  const items = await db.prepare(
    `SELECT oi.*, cat.code AS category_code
     FROM order_items oi
     JOIN products p ON p.id = oi.product_id
     JOIN categories cat ON cat.id = p.category_id
     WHERE oi.order_id = ?`,
  )
    .bind(id)
    .all();
  const payments = await db.prepare(
    `SELECT p.*,
            NULLIF(TRIM(COALESCE(uc.first_name, '') || ' ' || COALESCE(uc.last_name, '')), '') AS created_by_name,
            NULLIF(TRIM(COALESCE(uv.first_name, '') || ' ' || COALESCE(uv.last_name, '')), '') AS verified_by_name
     FROM payments p
     LEFT JOIN users uc ON uc.id = p.created_by_user_id
     LEFT JOIN users uv ON uv.id = p.verified_by_user_id
     WHERE p.order_id = ? ORDER BY p.created_at ASC`,
  )
    .bind(id)
    .all();
  const reservation = await db.prepare(`SELECT * FROM reservations WHERE order_id = ?`).bind(id).first<any>();
  const coupon = order.coupon_id
    ? await db.prepare(`SELECT * FROM coupons WHERE id = ?`).bind(order.coupon_id).first<any>()
    : null;
  const exchanges = await getOrderExchanges(db, id);
  const delivery = await getOrderDelivery(db, id);
  return {
    order,
    items: items.results ?? [],
    payments: payments.results ?? [],
    reservation: reservation ?? null,
    coupon: coupon ?? null,
    exchanges,
    delivery,
  };
}

salesRoutes.get("/orders/:id", requirePerm("sales.read"), async (c) => {
  await processExpirations(c.env.DB);
  const detail = await loadOrderDetail(c.env.DB, c.req.param("id"));
  if (!detail) throw new ApiError(404, "Orden no encontrada");
  if (!c.get("permissions").has("deliveries.read")) detail.delivery = null;
  return c.json(detail);
});

salesRoutes.post("/orders/:id/payments", requirePerm("payments.create"), async (c) => {
  await processExpirations(c.env.DB);
  const orderId = c.req.param("id");
  const order = await c.env.DB.prepare(`SELECT * FROM orders WHERE id = ?`).bind(orderId).first<any>();
  if (!order) throw new ApiError(404, "Orden no encontrada");
  if (["cancelled", "expired", "fulfilled"].includes(order.status)) throw new ApiError(400, "La orden no admite nuevos pagos");
  if (order.status === "paid") throw new ApiError(400, "La orden ya esta pagada");
  const body = await readJsonBody(c.req.raw);
  const method = String(body.method ?? "");
  if (!["cash", "qr"].includes(method)) throw new ApiError(400, "Metodo invalido: solo efectivo (cash) o QR");
  const amount = asInt(body.amount_bob, "amount_bob", { min: 1 });
  const remaining = Number(order.total_bob) - Number(order.amount_paid_verified_bob) - Number(order.amount_pending_bob);
  if (amount > remaining) throw new ApiError(400, `El monto excede el saldo pendiente (Bs ${remaining})`);
  const now = nowIso();
  const paymentId = newId("pay");
  await c.env.DB.prepare(
    `INSERT INTO payments (id, order_id, method, amount_bob, status, is_verified, reference_code, notes, created_by_user_id, created_at)
     VALUES (?, ?, ?, ?, 'received', 0, ?, ?, ?, ?)`,
  )
    .bind(paymentId, orderId, method, amount, optionalText(body.reference_code, 120), optionalText(body.notes, 300), c.get("user").id, now)
    .run();
  await c.env.DB.prepare(`UPDATE orders SET amount_pending_bob = ?, updated_at = ? WHERE id = ?`)
    .bind(Number(order.amount_pending_bob) + amount, now, orderId)
    .run();
  await notify(c.env.DB, "payment_received", "Pago recibido pendiente de verificacion", `Orden ${order.order_number}: ${method === "cash" ? "Efectivo" : "QR"} Bs ${amount} pendiente de verificacion.`, {
    severity: "important",
    entity_type: "orders",
    entity_id: orderId,
  });
  await audit(c.env.DB, c.get("user").id, "payment.create", "payments", paymentId, { after: { order_id: orderId, method, amount } });
  const updated = await c.env.DB.prepare(`SELECT * FROM orders WHERE id = ?`).bind(orderId).first();
  return c.json({ ok: true, payment_id: paymentId, order: updated }, 201);
});

salesRoutes.post("/payments/:id/verify", requirePerm("payments.verify"), async (c) => {
  await processExpirations(c.env.DB);
  const paymentId = c.req.param("id");
  const payment = await c.env.DB.prepare(`SELECT * FROM payments WHERE id = ?`).bind(paymentId).first<any>();
  if (!payment) throw new ApiError(404, "Pago no encontrado");
  if (payment.status !== "received") throw new ApiError(400, "El pago no esta pendiente de verificacion");
  const order = await c.env.DB.prepare(`SELECT * FROM orders WHERE id = ?`).bind(payment.order_id).first<any>();
  if (!order || ["cancelled", "expired"].includes(order.status)) throw new ApiError(400, "La orden no esta vigente");
  const now = nowIso();
  await c.env.DB.prepare(
    `UPDATE payments SET status = 'verified', is_verified = 1, verified_by_user_id = ?, verified_at = ? WHERE id = ?`,
  )
    .bind(c.get("user").id, now, paymentId)
    .run();
  const cashSession = await getOpenCashSession(c.env.DB);
  if (cashSession) {
    await c.env.DB.prepare(
      `INSERT INTO cash_movements (id, cash_session_id, movement_type, category, amount_bob, method, description, reference_type, reference_id, created_by_user_id, created_at)
       VALUES (?, ?, 'income', 'venta', ?, ?, ?, 'payment', ?, ?, ?)`,
    )
      .bind(newId("cmv"), cashSession.id, Number(payment.amount_bob), payment.method, `Pago verificado orden ${order.order_number}`, paymentId, c.get("user").id, now)
      .run();
  }
  const updatedOrder = await recalcOrderAfterPayment(c.env.DB, order.id, c.get("user").id);
  await notify(c.env.DB, "payment_verified", "Pago verificado", `Orden ${order.order_number}: pago ${payment.method === "cash" ? "en efectivo" : "por QR"} de Bs ${payment.amount_bob} verificado. Estado: ${updatedOrder.status}.`, {
    severity: "important",
    entity_type: "orders",
    entity_id: order.id,
  });
  await audit(c.env.DB, c.get("user").id, "payment.verify", "payments", paymentId, { after: { order_id: order.id, amount: payment.amount_bob } });
  return c.json({ ok: true, order: updatedOrder });
});

salesRoutes.post("/payments/:id/reject", requirePerm("payments.verify"), async (c) => {
  const paymentId = c.req.param("id");
  const payment = await c.env.DB.prepare(`SELECT * FROM payments WHERE id = ?`).bind(paymentId).first<any>();
  if (!payment) throw new ApiError(404, "Pago no encontrado");
  if (payment.status !== "received") throw new ApiError(400, "El pago no esta pendiente de verificacion");
  const body = await readJsonBody(c.req.raw);
  const now = nowIso();
  await c.env.DB.prepare(`UPDATE payments SET status = 'rejected', notes = COALESCE(notes, '') || ? WHERE id = ?`)
    .bind(` [rechazado: ${optionalText(body.reason, 200) ?? "sin motivo"}]`, paymentId)
    .run();
  const order = await c.env.DB.prepare(`SELECT * FROM orders WHERE id = ?`).bind(payment.order_id).first<any>();
  if (order) {
    await c.env.DB.prepare(`UPDATE orders SET amount_pending_bob = MAX(0, amount_pending_bob - ?), updated_at = ? WHERE id = ?`)
      .bind(Number(payment.amount_bob), now, order.id)
      .run();
  }
  await audit(c.env.DB, c.get("user").id, "payment.reject", "payments", paymentId, { metadata: { reason: body.reason ?? null } });
  return c.json({ ok: true });
});

salesRoutes.post("/orders/:id/cancel", requirePerm("sales.write"), async (c) => {
  const user = c.get("user");
  if (!ADMIN_ROLES.has(user.role_code)) throw new ApiError(403, "Solo administracion puede cancelar ventas");
  await processExpirations(c.env.DB);
  const orderId = c.req.param("id");
  const order = await c.env.DB.prepare(`SELECT * FROM orders WHERE id = ?`).bind(orderId).first<any>();
  if (!order) throw new ApiError(404, "Orden no encontrada");
  if (["cancelled", "expired", "fulfilled"].includes(order.status)) throw new ApiError(400, "La orden no puede cancelarse en su estado actual");
  const activeDelivery = await c.env.DB.prepare(
    `SELECT id, delivery_number, status FROM order_deliveries WHERE order_id = ? AND status <> 'delivered' LIMIT 1`,
  )
    .bind(orderId)
    .first<any>();
  if (activeDelivery) {
    throw new ApiError(400, "La orden tiene una entrega en curso; la cancelacion de entregas requiere una politica aprobada");
  }
  const body = await readJsonBody(c.req.raw);
  const reason = optionalText(body.reason, 300) ?? "Cancelacion administrativa";
  const now = nowIso();
  await restoreOrderStock(c.env.DB, orderId, "SALE_CANCEL", user.id, reason);
  let coupon = null;
  if (Number(order.amount_paid_verified_bob) > 0) {
    coupon = await createCoupon(c.env.DB, order.customer_id, Number(order.amount_paid_verified_bob), null, `Cancelacion orden ${order.order_number}`);
  }
  await restoreOrderCoupon(c.env.DB, order);
  await c.env.DB.prepare(`UPDATE payments SET status = 'rejected' WHERE order_id = ? AND status = 'received'`).bind(orderId).run();
  await c.env.DB.prepare(`UPDATE reservations SET status = 'cancelled', resolved_at = ?, updated_at = ? WHERE order_id = ? AND status = 'active'`)
    .bind(now, now, orderId)
    .run();
  await c.env.DB.prepare(`UPDATE orders SET status = 'cancelled', cancelled_at = ?, cancellation_reason = ?, updated_at = ? WHERE id = ?`)
    .bind(now, reason, now, orderId)
    .run();
  await notify(c.env.DB, "order_cancelled", "Venta cancelada", `Orden ${order.order_number} cancelada: ${reason}.${coupon ? ` Saldo convertido en cupon ${coupon.code}.` : ""}`, {
    severity: "warning",
    entity_type: "orders",
    entity_id: orderId,
  });
  await audit(c.env.DB, user.id, "order.cancel", "orders", orderId, { after: { reason, coupon_code: coupon?.code ?? null } });
  const updated = await c.env.DB.prepare(`SELECT * FROM orders WHERE id = ?`).bind(orderId).first();
  return c.json({ ok: true, order: updated, coupon: coupon ?? null });
});

salesRoutes.post("/orders/:id/fulfill", requirePerm("sales.write"), requirePerm("deliveries.write"), async (c) => {
  const orderId = c.req.param("id");
  const order = await c.env.DB.prepare(`SELECT * FROM orders WHERE id = ?`).bind(orderId).first<any>();
  if (!order) throw new ApiError(404, "Orden no encontrada");
  if (order.status !== "paid") throw new ApiError(400, "Solo se puede entregar una orden pagada");
  const result = await syncLegacyOrderFulfill(c.env.DB, order, c.get("user").id);
  const updated = await c.env.DB.prepare(`SELECT * FROM orders WHERE id = ?`).bind(orderId).first<any>();
  if (updated?.status !== "fulfilled") {
    throw new ApiError(500, "No se pudo verificar que la orden haya quedado entregada");
  }
  if (result.confirmed) {
    await audit(c.env.DB, c.get("user").id, "order.fulfill", "orders", orderId, {
      before: { status: "paid" },
      after: { status: "fulfilled" },
      metadata: { delivery_tracking: "legacy_endpoint", delivery_id: result.deliveryId },
    });
  }
  return c.json({ ok: true, order: updated });
});

salesRoutes.get("/coupons", requirePerm("sales.read"), async (c) => {
  const customerId = String(c.req.query("customer_id") ?? "").trim();
  const status = String(c.req.query("status") ?? "").trim();
  const clauses = ["1 = 1"];
  const params: any[] = [];
  if (customerId) { clauses.push("cp.customer_id = ?"); params.push(customerId); }
  if (status) { clauses.push("cp.status = ?"); params.push(status); }
  const rows = await c.env.DB.prepare(
    `SELECT cp.*, c.ci AS customer_ci, c.first_name AS customer_first_name, c.last_name AS customer_last_name
     FROM coupons cp JOIN customers c ON c.id = cp.customer_id
     WHERE ${clauses.join(" AND ")} ORDER BY cp.created_at DESC LIMIT 200`,
  )
    .bind(...params)
    .all();
  const now = nowIso();
  for (const r of rows.results ?? []) {
    if ((r as any).status === "active" && (r as any).expires_at && (r as any).expires_at <= now) (r as any).status = "expired";
  }
  return c.json({ coupons: rows.results ?? [] });
});

salesRoutes.get("/expirations/process", requirePerm("sales.write"), async (c) => {
  const result = await processExpirations(c.env.DB);
  return c.json({ ok: true, ...result });
});
