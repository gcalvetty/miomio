import { Hono } from "hono";
import { requireAuth, requirePerm } from "./auth";
import {
  ApiError,
  AppEnv,
  asInt,
  audit,
  getOpenCashSession,
  newId,
  notify,
  nowIso,
  optionalText,
  readJsonBody,
  requireText,
} from "./util";

const GARMENT_CATEGORIES = new Set(["ropa_nueva", "ropa_seleccionada"]);
const ACTIVE_EXCHANGE_STATUSES = new Set(["pending", "completed"]);
const MAX_EXCHANGE_LINES = 20;

type Db = D1Database;

const EXCHANGE_SELECT = `SELECT e.*, o.order_number, o.customer_id,
       c.ci AS customer_ci, c.first_name AS customer_first_name, c.last_name AS customer_last_name,
       NULLIF(TRIM(COALESCE(uc.first_name, '') || ' ' || COALESCE(uc.last_name, '')), '') AS created_by_name,
       NULLIF(TRIM(COALESCE(uv.first_name, '') || ' ' || COALESCE(uv.last_name, '')), '') AS payment_verified_by_name,
       NULLIF(TRIM(COALESCE(ur.first_name, '') || ' ' || COALESCE(ur.last_name, '')), '') AS completed_by_name
  FROM order_exchanges e
  JOIN orders o ON o.id = e.order_id
  JOIN customers c ON c.id = o.customer_id
  LEFT JOIN users uc ON uc.id = e.created_by_user_id
  LEFT JOIN users uv ON uv.id = e.payment_verified_by_user_id
  LEFT JOIN users ur ON ur.id = e.completed_by_user_id`;

async function loadExchangeItems(db: Db, exchangeId: string): Promise<any[]> {
  const rows = await db.prepare(`SELECT * FROM order_exchange_items WHERE exchange_id = ? ORDER BY line_order ASC, id ASC`)
    .bind(exchangeId)
    .all<any>();
  return rows.results ?? [];
}

export async function getOrderExchanges(db: Db, orderId: string): Promise<any[]> {
  const rows = await db.prepare(`SELECT * FROM order_exchanges WHERE order_id = ? ORDER BY created_at DESC, id DESC`)
    .bind(orderId)
    .all<any>();
  const exchanges = rows.results ?? [];
  for (const exchange of exchanges) {
    exchange.items = await loadExchangeItems(db, exchange.id);
  }
  return exchanges;
}

async function loadExchangeDetail(db: Db, id: string): Promise<{ exchange: any; items: any[] } | null> {
  const exchange = await db.prepare(`${EXCHANGE_SELECT} WHERE e.id = ?`).bind(id).first<any>();
  if (!exchange) return null;
  return { exchange, items: await loadExchangeItems(db, id) };
}

async function getExchangeForAction(db: Db, id: string): Promise<any> {
  const exchange = await db.prepare(`${EXCHANGE_SELECT} WHERE e.id = ?`).bind(id).first<any>();
  if (!exchange) throw new ApiError(404, "Cambio no encontrado");
  return exchange;
}

async function completeExchange(
  db: Db,
  exchange: any,
  actorUserId: string,
  opts: { verifyPayment: boolean },
): Promise<void> {
  const items = await loadExchangeItems(db, exchange.id);
  if (items.length === 0) throw new ApiError(400, "El cambio no tiene productos");

  const variantIds = new Set<string>();
  for (const item of items) {
    variantIds.add(item.original_variant_id);
    variantIds.add(item.replacement_variant_id);
  }
  const variants = new Map<string, any>();
  for (const variantId of variantIds) {
    const variant = await db.prepare(`SELECT * FROM product_variants WHERE id = ?`).bind(variantId).first<any>();
    if (!variant) throw new ApiError(400, "Variante no encontrada para completar el cambio");
    variants.set(variantId, variant);
  }

  const now = nowIso();
  const runningStock = new Map<string, number>();
  for (const [variantId, variant] of variants) runningStock.set(variantId, Number(variant.stock_qty));

  const statements: D1PreparedStatement[] = [];

  // Primero ingresan las prendas originales; luego se descuentan los reemplazos.
  for (const item of items) {
    const variantId = String(item.original_variant_id);
    const quantity = Number(item.quantity);
    const previous = runningStock.get(variantId)!;
    const next = previous + quantity;
    runningStock.set(variantId, next);
    statements.push(
      db.prepare(`UPDATE product_variants SET stock_qty = ?, updated_at = ? WHERE id = ?`).bind(next, now, variantId),
      db.prepare(
        `INSERT INTO inventory_movements (id, variant_id, movement_type, quantity, signed_quantity, previous_stock, new_stock, reason, reference_type, reference_id, actor_user_id, created_at)
         VALUES (?, ?, 'EXCHANGE_IN', ?, ?, ?, ?, ?, 'order_exchange', ?, ?, ?)`,
      )
        .bind(
          newId("mov"), variantId, quantity, quantity, previous, next,
          `Cambio ${exchange.exchange_number}: ingreso prenda original (orden ${exchange.order_number})`,
          exchange.id, actorUserId, now,
        ),
    );
  }

  for (const item of items) {
    const variantId = String(item.replacement_variant_id);
    const quantity = Number(item.quantity);
    const previous = runningStock.get(variantId)!;
    if (previous < quantity) {
      const label = [item.replacement_product_name, item.replacement_variant_label].filter(Boolean).join(" / ");
      throw new ApiError(400, `Stock insuficiente para completar el cambio (${label}): disponible ${previous}`);
    }
    const next = previous - quantity;
    runningStock.set(variantId, next);
    statements.push(
      db.prepare(`UPDATE product_variants SET stock_qty = ?, updated_at = ? WHERE id = ?`).bind(next, now, variantId),
      db.prepare(
        `INSERT INTO inventory_movements (id, variant_id, movement_type, quantity, signed_quantity, previous_stock, new_stock, reason, reference_type, reference_id, actor_user_id, created_at)
         VALUES (?, ?, 'EXCHANGE_OUT', ?, ?, ?, ?, ?, 'order_exchange', ?, ?, ?)`,
      )
        .bind(
          newId("mov"), variantId, quantity, -quantity, previous, next,
          `Cambio ${exchange.exchange_number}: entrega reemplazo (orden ${exchange.order_number})`,
          exchange.id, actorUserId, now,
        ),
    );
  }

  if (opts.verifyPayment) {
    const cashSession = await getOpenCashSession(db);
    if (cashSession) {
      statements.push(
        db.prepare(
          `INSERT INTO cash_movements (id, cash_session_id, movement_type, category, amount_bob, method, description, reference_type, reference_id, created_by_user_id, created_at)
           VALUES (?, ?, 'income', 'cambio', ?, ?, ?, 'order_exchange', ?, ?, ?)`,
        ).bind(
          newId("cmv"), cashSession.id, Number(exchange.total_due_bob), exchange.payment_method,
          `Cambio ${exchange.exchange_number} orden ${exchange.order_number}: diferencia + segundo envio`,
          exchange.id, actorUserId, now,
        ),
      );
    }
    statements.push(
      db.prepare(
        `UPDATE order_exchanges
         SET status = 'completed', payment_status = 'verified',
             payment_verified_by_user_id = ?, payment_verified_at = ?,
             completed_by_user_id = ?, completed_at = ?, updated_at = ?
         WHERE id = ?`,
      ).bind(actorUserId, now, actorUserId, now, now, exchange.id),
    );
  } else {
    statements.push(
      db.prepare(
        `UPDATE order_exchanges
         SET status = 'completed', completed_by_user_id = ?, completed_at = ?, updated_at = ?
         WHERE id = ?`,
      ).bind(actorUserId, now, now, exchange.id),
    );
  }

  await db.batch(statements);

  await audit(db, actorUserId, "exchange.complete", "order_exchanges", exchange.id, {
    before: { status: exchange.status, payment_status: exchange.payment_status },
    after: {
      status: "completed",
      payment_status: opts.verifyPayment ? "verified" : exchange.payment_status,
      total_due_bob: Number(exchange.total_due_bob),
      order_id: exchange.order_id,
      exchange_number: exchange.exchange_number,
    },
    metadata: {
      payment_method: exchange.payment_method ?? null,
      payment_reference: exchange.payment_reference ?? null,
      payment_verified: opts.verifyPayment,
    },
  });
  await notify(
    db,
    "exchange_completed",
    "Cambio completado",
    `Cambio ${exchange.exchange_number} de la orden ${exchange.order_number}: stock actualizado y ${opts.verifyPayment ? `pago verificado por Bs ${exchange.total_due_bob}` : "sin pago adicional"}.`,
    { severity: "important", entity_type: "order_exchanges", entity_id: exchange.id },
  );
}

export const exchangeRoutes = new Hono<AppEnv>();
exchangeRoutes.use("/orders/:id/exchanges", requireAuth);
exchangeRoutes.use("/exchanges", requireAuth);
exchangeRoutes.use("/exchanges/*", requireAuth);

exchangeRoutes.get("/exchanges", requirePerm("sales.read"), async (c) => {
  const status = String(c.req.query("status") ?? "").trim();
  const clauses = ["1 = 1"];
  const params: any[] = [];
  if (status) {
    clauses.push("e.status = ?");
    params.push(status);
  }
  const rows = await c.env.DB.prepare(
    `${EXCHANGE_SELECT} WHERE ${clauses.join(" AND ")} ORDER BY e.created_at DESC, e.id DESC LIMIT 200`,
  )
    .bind(...params)
    .all<any>();
  return c.json({ exchanges: rows.results ?? [] });
});

exchangeRoutes.get("/exchanges/:id", requirePerm("sales.read"), async (c) => {
  const detail = await loadExchangeDetail(c.env.DB, c.req.param("id"));
  if (!detail) throw new ApiError(404, "Cambio no encontrado");
  return c.json(detail);
});

exchangeRoutes.post("/orders/:id/exchanges", requirePerm("sales.write"), async (c) => {
  const orderId = c.req.param("id");
  const order = await c.env.DB.prepare(
    `SELECT o.*, c.ci AS customer_ci, c.first_name AS customer_first_name, c.last_name AS customer_last_name
     FROM orders o JOIN customers c ON c.id = o.customer_id WHERE o.id = ?`,
  )
    .bind(orderId)
    .first<any>();
  if (!order) throw new ApiError(404, "Orden no encontrada");
  if (order.status !== "fulfilled") {
    throw new ApiError(400, "Solo se puede registrar un cambio sobre una orden entregada");
  }
  const existing = await c.env.DB.prepare(
    `SELECT id, exchange_number, status FROM order_exchanges WHERE order_id = ? AND status IN ('pending','completed') LIMIT 1`,
  )
    .bind(orderId)
    .first<any>();
  if (existing) throw new ApiError(409, "Esta compra ya tiene un cambio registrado o en curso");

  const body = await readJsonBody(c.req.raw);
  const rawItems = Array.isArray(body.items) ? body.items : [];
  if (rawItems.length === 0) throw new ApiError(400, "Debe incluir al menos una prenda a cambiar");
  if (rawItems.length > MAX_EXCHANGE_LINES) throw new ApiError(400, `El cambio admite hasta ${MAX_EXCHANGE_LINES} lineas`);
  const shippingFee = asInt(body.shipping_fee_bob ?? 0, "shipping_fee_bob", { min: 0, max: 100000 });
  const reason = optionalText(body.reason, 300);

  const orderItemsRes = await c.env.DB.prepare(
    `SELECT oi.*, p.category_id, cat.code AS category_code
     FROM order_items oi
     JOIN products p ON p.id = oi.product_id
     JOIN categories cat ON cat.id = p.category_id
     WHERE oi.order_id = ?`,
  )
    .bind(orderId)
    .all<any>();
  const orderItems = new Map<string, any>();
  for (const row of orderItemsRes.results ?? []) orderItems.set(String(row.id), row);

  const seenOrderItems = new Set<string>();
  const preparedItems: any[] = [];
  let priceDifference = 0;
  let lineOrder = 0;

  for (const raw of rawItems) {
    const orderItemId = requireText(raw?.order_item_id, "order_item_id", 80);
    if (seenOrderItems.has(orderItemId)) {
      throw new ApiError(400, "No se puede repetir el mismo producto original en el cambio");
    }
    seenOrderItems.add(orderItemId);
    const original = orderItems.get(orderItemId);
    if (!original) throw new ApiError(404, "El producto original no pertenece a la orden");
    if (!GARMENT_CATEGORIES.has(String(original.category_code))) {
      throw new ApiError(400, "Solo se pueden cambiar prendas de ropa nueva o seleccionada");
    }
    const quantity = asInt(raw?.quantity ?? 1, "quantity", { min: 1, max: Number(original.quantity) });
    const replacementVariantId = requireText(raw?.replacement_variant_id, "replacement_variant_id", 80);
    const replacement = await c.env.DB.prepare(
      `SELECT v.*, p.name AS product_name, p.price_bob AS product_price, p.status AS product_status, p.category_id
       FROM product_variants v JOIN products p ON p.id = v.product_id WHERE v.id = ?`,
    )
      .bind(replacementVariantId)
      .first<any>();
    if (!replacement) throw new ApiError(404, "Variante de reemplazo no encontrada");
    if (!replacement.active || replacement.product_status !== "active") {
      throw new ApiError(400, "La variante o producto de reemplazo no esta disponible");
    }
    if (String(replacement.id) === String(original.variant_id)) {
      throw new ApiError(400, "El reemplazo debe ser una variante distinta a la original");
    }
    const originalUnit = Number(original.unit_price_bob);
    const replacementUnit = Number(replacement.product_price);
    if (replacementUnit < originalUnit) {
      throw new ApiError(400, `El producto de reemplazo debe tener valor igual o mayor (original Bs ${originalUnit})`);
    }
    if (Number(replacement.stock_qty) < quantity) {
      throw new ApiError(400, `Stock insuficiente para ${replacement.product_name} (${replacement.variant_code}): disponible ${replacement.stock_qty}`);
    }
    const lineDifference = (replacementUnit - originalUnit) * quantity;
    priceDifference += lineDifference;
    const replacementLabel = [replacement.size_label, replacement.color, replacement.variant_code].filter(Boolean).join(" / ") || null;
    preparedItems.push({
      order_item_id: orderItemId,
      original_variant_id: original.variant_id,
      original_product_name: original.product_name_snapshot,
      original_variant_label: original.variant_label_snapshot,
      original_unit_price_bob: originalUnit,
      replacement_variant_id: replacement.id,
      replacement_product_name: replacement.product_name,
      replacement_variant_label: replacementLabel,
      replacement_unit_price_bob: replacementUnit,
      quantity,
      price_difference_bob: lineDifference,
      line_order: lineOrder++,
    });
  }

  const totalDue = priceDifference + shippingFee;
  const exchangeId = newId("exc");
  const counter = await c.env.DB.prepare(
    `UPDATE counters SET value = value + 1 WHERE name = 'exchange_number' RETURNING value`,
  ).first<any>();
  const exchangeNumber = `CAM-${String(counter?.value ?? Date.now()).padStart(6, "0")}`;
  const paymentStatus = totalDue > 0 ? "pending" : "not_required";
  const now = nowIso();

  const statements: D1PreparedStatement[] = [
    c.env.DB.prepare(
      `INSERT INTO order_exchanges (id, exchange_number, order_id, status, price_difference_bob, shipping_fee_bob, total_due_bob,
         payment_status, reason, created_by_user_id, created_at, updated_at)
       VALUES (?, ?, ?, 'pending', ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).bind(
      exchangeId, exchangeNumber, orderId, priceDifference, shippingFee, totalDue,
      paymentStatus, reason, c.get("user").id, now, now,
    ),
  ];
  for (const item of preparedItems) {
    statements.push(
      c.env.DB.prepare(
        `INSERT INTO order_exchange_items (id, exchange_id, line_order, order_item_id,
           original_variant_id, original_product_name, original_variant_label, original_unit_price_bob,
           replacement_variant_id, replacement_product_name, replacement_variant_label, replacement_unit_price_bob,
           quantity, price_difference_bob)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      ).bind(
        newId("exi"), exchangeId, item.line_order, item.order_item_id,
        item.original_variant_id, item.original_product_name, item.original_variant_label, item.original_unit_price_bob,
        item.replacement_variant_id, item.replacement_product_name, item.replacement_variant_label, item.replacement_unit_price_bob,
        item.quantity, item.price_difference_bob,
      ),
    );
  }
  await c.env.DB.batch(statements);

  await audit(c.env.DB, c.get("user").id, "exchange.create", "order_exchanges", exchangeId, {
    after: {
      exchange_number: exchangeNumber,
      order_id: orderId,
      order_number: order.order_number,
      price_difference_bob: priceDifference,
      shipping_fee_bob: shippingFee,
      total_due_bob: totalDue,
      payment_status: paymentStatus,
      items: preparedItems.map((it) => ({
        order_item_id: it.order_item_id,
        original_variant_id: it.original_variant_id,
        replacement_variant_id: it.replacement_variant_id,
        quantity: it.quantity,
        price_difference_bob: it.price_difference_bob,
      })),
    },
  });
  await notify(
    c.env.DB,
    "exchange_created",
    "Cambio registrado",
    `Cambio ${exchangeNumber} para la orden ${order.order_number}: diferencia Bs ${priceDifference} + segundo envio Bs ${shippingFee} = Bs ${totalDue}.`,
    { severity: "important", entity_type: "order_exchanges", entity_id: exchangeId },
  );

  const detail = await loadExchangeDetail(c.env.DB, exchangeId);
  return c.json({ ok: true, ...detail }, 201);
});

exchangeRoutes.post("/exchanges/:id/payments", requirePerm("payments.create"), async (c) => {
  const exchange = await getExchangeForAction(c.env.DB, c.req.param("id"));
  if (exchange.status !== "pending") throw new ApiError(400, "El cambio no admite nuevos pagos en su estado actual");
  const totalDue = Number(exchange.total_due_bob);
  if (totalDue <= 0) throw new ApiError(400, "Este cambio no requiere pago adicional");
  if (exchange.payment_status === "received") throw new ApiError(400, "El pago del cambio ya esta pendiente de verificacion");
  if (exchange.payment_status === "verified") throw new ApiError(400, "El pago del cambio ya fue verificado");

  const body = await readJsonBody(c.req.raw);
  const method = String(body.method ?? "");
  if (!["cash", "qr"].includes(method)) throw new ApiError(400, "Metodo invalido: solo efectivo (cash) o QR");
  const amount = asInt(body.amount_bob, "amount_bob", { min: 1 });
  if (amount !== totalDue) {
    throw new ApiError(400, `El pago debe cubrir exactamente el total del cambio (Bs ${totalDue})`);
  }
  const now = nowIso();
  await c.env.DB.prepare(
    `UPDATE order_exchanges
     SET payment_status = 'received', payment_method = ?, payment_amount_bob = ?, payment_reference = ?, payment_notes = ?,
         payment_received_by_user_id = ?, payment_received_at = ?,
         payment_rejected_by_user_id = NULL, payment_rejected_at = NULL, payment_rejection_reason = NULL,
         updated_at = ?
     WHERE id = ?`,
  )
    .bind(
      method, amount, optionalText(body.reference_code, 120), optionalText(body.notes, 300),
      c.get("user").id, now, now, exchange.id,
    )
    .run();

  await audit(c.env.DB, c.get("user").id, "exchange.payment_received", "order_exchanges", exchange.id, {
    after: { payment_status: "received", method, amount, exchange_number: exchange.exchange_number },
  });
  const detail = await loadExchangeDetail(c.env.DB, exchange.id);
  return c.json({ ok: true, ...detail });
});

exchangeRoutes.post("/exchanges/:id/reject-payment", requirePerm("payments.verify"), async (c) => {
  const exchange = await getExchangeForAction(c.env.DB, c.req.param("id"));
  if (exchange.status !== "pending") throw new ApiError(400, "El cambio no esta pendiente");
  if (exchange.payment_status !== "received") throw new ApiError(400, "No hay un pago pendiente de verificacion");
  const body = await readJsonBody(c.req.raw);
  const reason = optionalText(body.reason, 200) ?? "Pago rechazado";
  const now = nowIso();
  await c.env.DB.prepare(
    `UPDATE order_exchanges
     SET payment_status = 'rejected', payment_rejected_by_user_id = ?, payment_rejected_at = ?, payment_rejection_reason = ?, updated_at = ?
     WHERE id = ?`,
  )
    .bind(c.get("user").id, now, reason, now, exchange.id)
    .run();
  await audit(c.env.DB, c.get("user").id, "exchange.payment_reject", "order_exchanges", exchange.id, {
    metadata: { reason, exchange_number: exchange.exchange_number },
  });
  const detail = await loadExchangeDetail(c.env.DB, exchange.id);
  return c.json({ ok: true, ...detail });
});

exchangeRoutes.post("/exchanges/:id/verify-payment", requirePerm("payments.verify"), async (c) => {
  const exchange = await getExchangeForAction(c.env.DB, c.req.param("id"));
  if (exchange.status !== "pending") throw new ApiError(400, "El cambio no esta pendiente");
  if (exchange.payment_status !== "received") throw new ApiError(400, "No hay un pago pendiente de verificacion");
  if (Number(exchange.total_due_bob) <= 0) throw new ApiError(400, "Este cambio no requiere pago");
  await completeExchange(c.env.DB, exchange, c.get("user").id, { verifyPayment: true });
  const detail = await loadExchangeDetail(c.env.DB, exchange.id);
  return c.json({ ok: true, ...detail });
});

exchangeRoutes.post("/exchanges/:id/complete", requirePerm("sales.write"), async (c) => {
  const exchange = await getExchangeForAction(c.env.DB, c.req.param("id"));
  if (exchange.status !== "pending") throw new ApiError(400, "El cambio no esta pendiente");
  if (Number(exchange.total_due_bob) !== 0 || exchange.payment_status !== "not_required") {
    throw new ApiError(400, "El cambio requiere pago verificado antes de completarse");
  }
  await completeExchange(c.env.DB, exchange, c.get("user").id, { verifyPayment: false });
  const detail = await loadExchangeDetail(c.env.DB, exchange.id);
  return c.json({ ok: true, ...detail });
});

exchangeRoutes.post("/exchanges/:id/reject", requirePerm("sales.write"), async (c) => {
  const exchange = await getExchangeForAction(c.env.DB, c.req.param("id"));
  if (exchange.status !== "pending") throw new ApiError(400, "Solo se puede rechazar un cambio pendiente");
  if (!ACTIVE_EXCHANGE_STATUSES.has(exchange.status)) throw new ApiError(400, "El cambio no esta activo");
  const body = await readJsonBody(c.req.raw);
  const reason = optionalText(body.reason, 300) ?? "Cambio rechazado";
  const now = nowIso();
  const markPaymentRejected = exchange.payment_status === "received";
  if (markPaymentRejected) {
    await c.env.DB.prepare(
      `UPDATE order_exchanges
       SET status = 'rejected', rejection_reason = ?, rejected_by_user_id = ?, rejected_at = ?,
           payment_status = 'rejected', payment_rejected_by_user_id = ?, payment_rejected_at = ?, payment_rejection_reason = ?,
           updated_at = ?
       WHERE id = ?`,
    )
      .bind(reason, c.get("user").id, now, c.get("user").id, now, `Cambio rechazado: ${reason}`, now, exchange.id)
      .run();
  } else {
    await c.env.DB.prepare(
      `UPDATE order_exchanges
       SET status = 'rejected', rejection_reason = ?, rejected_by_user_id = ?, rejected_at = ?, updated_at = ?
       WHERE id = ?`,
    )
      .bind(reason, c.get("user").id, now, now, exchange.id)
      .run();
  }
  await audit(c.env.DB, c.get("user").id, "exchange.reject", "order_exchanges", exchange.id, {
    before: { status: exchange.status, payment_status: exchange.payment_status },
    after: { status: "rejected", reason, exchange_number: exchange.exchange_number },
  });
  await notify(
    c.env.DB,
    "exchange_rejected",
    "Cambio rechazado",
    `Cambio ${exchange.exchange_number} de la orden ${exchange.order_number} rechazado: ${reason}.`,
    { severity: "warning", entity_type: "order_exchanges", entity_id: exchange.id },
  );
  const detail = await loadExchangeDetail(c.env.DB, exchange.id);
  return c.json({ ok: true, ...detail });
});
