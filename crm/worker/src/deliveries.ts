import { Hono } from "hono";
import { requireAuth, requirePerm } from "./auth";
import {
  ApiError,
  AppEnv,
  audit,
  newId,
  notify,
  nowIso,
  optionalText,
  readJsonBody,
  requireText,
} from "./util";

type Db = D1Database;

// Seguimiento y trazabilidad de entregas (regla 52).
// Sin modalidades, tarifas ni politicas comerciales no aprobadas.
const DELIVERY_STATUSES = new Set(["pending", "preparing", "dispatched", "delivered"]);
const EVENT_TYPES = new Set(["observation", "incident"]);

const DELIVERY_SELECT = `SELECT d.*, o.order_number, o.status AS order_status, o.customer_id,
       c.ci AS customer_ci, c.first_name AS customer_first_name, c.last_name AS customer_last_name,
       NULLIF(TRIM(COALESCE(uc.first_name, '') || ' ' || COALESCE(uc.last_name, '')), '') AS created_by_name,
       NULLIF(TRIM(COALESCE(up.first_name, '') || ' ' || COALESCE(up.last_name, '')), '') AS prepared_by_name,
       NULLIF(TRIM(COALESCE(ud.first_name, '') || ' ' || COALESCE(ud.last_name, '')), '') AS dispatched_by_name,
       NULLIF(TRIM(COALESCE(uv.first_name, '') || ' ' || COALESCE(uv.last_name, '')), '') AS delivered_by_name,
       (SELECT count(*) FROM order_delivery_events ev WHERE ev.delivery_id = d.id) AS event_count,
       (SELECT count(*) FROM order_delivery_events ev WHERE ev.delivery_id = d.id AND ev.event_type = 'incident') AS incident_count
  FROM order_deliveries d
  JOIN orders o ON o.id = d.order_id
  JOIN customers c ON c.id = o.customer_id
  LEFT JOIN users uc ON uc.id = d.created_by_user_id
  LEFT JOIN users up ON up.id = d.prepared_by_user_id
  LEFT JOIN users ud ON ud.id = d.dispatched_by_user_id
  LEFT JOIN users uv ON uv.id = d.delivered_by_user_id`;

function batchChanges(result: any): number {
  return Number(result?.meta?.changes ?? 0);
}

async function loadDeliveryEvents(db: Db, deliveryId: string): Promise<any[]> {
  const rows = await db
    .prepare(
      `SELECT ev.*, NULLIF(TRIM(COALESCE(u.first_name, '') || ' ' || COALESCE(u.last_name, '')), '') AS actor_name
       FROM order_delivery_events ev
       LEFT JOIN users u ON u.id = ev.actor_user_id
       WHERE ev.delivery_id = ?
       ORDER BY ev.created_at ASC, ev.rowid ASC`,
    )
    .bind(deliveryId)
    .all<any>();
  return rows.results ?? [];
}

export async function getOrderDelivery(db: Db, orderId: string): Promise<any | null> {
  const delivery = await db.prepare(`${DELIVERY_SELECT} WHERE d.order_id = ?`).bind(orderId).first<any>();
  if (!delivery) return null;
  delivery.events = await loadDeliveryEvents(db, delivery.id);
  return delivery;
}

async function loadDeliveryDetail(db: Db, id: string): Promise<{ delivery: any; events: any[] }> {
  const delivery = await db.prepare(`${DELIVERY_SELECT} WHERE d.id = ?`).bind(id).first<any>();
  if (!delivery) return { delivery: null, events: [] };
  const events = await loadDeliveryEvents(db, id);
  delivery.events = events;
  return { delivery, events };
}

async function getDeliveryForAction(db: Db, id: string): Promise<any> {
  const delivery = await db.prepare(`${DELIVERY_SELECT} WHERE d.id = ?`).bind(id).first<any>();
  if (!delivery) throw new ApiError(404, "Entrega no encontrada");
  return delivery;
}

function assertOrderPaidForDelivery(delivery: any): void {
  if (delivery.order_status !== "paid") {
    throw new ApiError(400, "La orden asociada no esta pagada o ya no admite movimientos de entrega");
  }
}

async function verifyOrderAndDeliveryState(
  db: Db,
  deliveryId: string,
  opts: { deliveryStatus: string; orderStatus: string },
): Promise<void> {
  const persisted = await db
    .prepare(
      `SELECT d.status AS delivery_status, o.status AS order_status
       FROM order_deliveries d
       JOIN orders o ON o.id = d.order_id
       WHERE d.id = ?`,
    )
    .bind(deliveryId)
    .first<any>();
  if (persisted?.delivery_status !== opts.deliveryStatus || persisted?.order_status !== opts.orderStatus) {
    throw new ApiError(500, "No se pudo verificar el estado persistido de la entrega y la orden");
  }
}

// Confirmacion atomica: actualiza entrega + evento y el trigger de base de datos
// marca la orden como fulfilled en la misma sentencia. Si la orden no esta pagada,
// el trigger aborta y D1 revierte el batch completo.
async function confirmDeliveryRecord(
  db: Db,
  deliveryId: string,
  actorUserId: string,
  notes: string | null,
): Promise<{ idempotent: boolean }> {
  const delivery = await getDeliveryForAction(db, deliveryId);
  if (delivery.status === "delivered") {
    if (delivery.order_status !== "fulfilled") {
      throw new ApiError(409, "La entrega ya fue confirmada pero la orden no figura como entregada");
    }
    return { idempotent: true };
  }
  if (delivery.status !== "preparing" && delivery.status !== "dispatched") {
    throw new ApiError(400, "Debe registrar la preparacion antes de confirmar la entrega");
  }
  assertOrderPaidForDelivery(delivery);
  const now = nowIso();

  let results: any[];
  try {
    results = await db.batch([
      db
        .prepare(
          `UPDATE order_deliveries
           SET status = 'delivered', delivered_by_user_id = ?, delivered_at = ?,
               observations = COALESCE(?, observations), updated_at = ?
           WHERE id = ? AND status IN ('preparing','dispatched')
             AND EXISTS (SELECT 1 FROM orders WHERE id = order_deliveries.order_id AND status = 'paid')`,
        )
        .bind(actorUserId, now, notes, now, deliveryId),
      db
        .prepare(
          `INSERT INTO order_delivery_events (id, delivery_id, event_type, status_before, status_after, actor_user_id, notes, created_at)
           SELECT ?, d.id, 'delivered', ?, 'delivered', ?, ?, ?
           FROM order_deliveries d
           JOIN orders o ON o.id = d.order_id
           WHERE d.id = ? AND d.status = 'delivered' AND d.delivered_at = ? AND o.status = 'fulfilled'`,
        )
        .bind(newId("dle"), delivery.status, actorUserId, notes ?? "Entrega confirmada", now, deliveryId, now),
    ]);
  } catch (err) {
    const current = await getDeliveryForAction(db, deliveryId);
    if (current.status === "delivered" && current.order_status === "fulfilled") {
      return { idempotent: true };
    }
    if (current.order_status !== "paid") {
      throw new ApiError(400, "La orden asociada no esta pagada o ya no admite movimientos de entrega");
    }
    throw err;
  }

  // D1 puede reportar en meta.changes tambien las filas tocadas por triggers
  // (la orden fulfilled por el trigger): 0 significa "sin transicion"; >= 1, cambio.
  const deliveryChanges = batchChanges(results[0]);
  if (deliveryChanges === 0) {
    const current = await getDeliveryForAction(db, deliveryId);
    if (current.status === "delivered" && current.order_status === "fulfilled") {
      return { idempotent: true };
    }
    throw new ApiError(409, "La entrega cambio de estado; recargue e intente nuevamente");
  }
  if (deliveryChanges < 1 || batchChanges(results[1]) !== 1) {
    throw new ApiError(500, "No se pudo registrar la confirmacion completa de la entrega");
  }

  // Comprobacion expresa posterior al batch: no se asume exito por el solo retorno de D1.
  // Se verifica que la orden haya cambiado a fulfilled y que el evento delivered exista.
  await verifyOrderAndDeliveryState(db, deliveryId, { deliveryStatus: "delivered", orderStatus: "fulfilled" });
  const deliveredEvent = await db
    .prepare(`SELECT id FROM order_delivery_events WHERE delivery_id = ? AND event_type = 'delivered' LIMIT 1`)
    .bind(deliveryId)
    .first<any>();
  if (!deliveredEvent) {
    throw new ApiError(500, "No se pudo verificar el evento de confirmacion de la entrega");
  }
  return { idempotent: false };
}

// Compatibilidad con el flujo existente POST /orders/:id/fulfill:
// deja trazabilidad de entrega y actualiza la orden de forma atomica.
// Si ya existe una entrega pendiente, exige completar el flujo de entregas.
export async function syncLegacyOrderFulfill(
  db: Db,
  order: any,
  actorUserId: string,
): Promise<{ confirmed: boolean; deliveryId: string }> {
  let existing = await db.prepare(`SELECT * FROM order_deliveries WHERE order_id = ?`).bind(order.id).first<any>();
  const now = nowIso();

  if (!existing) {
    const deliveryId = newId("dlv");
    const note = "Entrega confirmada desde la orden (flujo compatible)";
    let results: any[] | null = null;
    try {
      results = await db.batch([
        db.prepare(`UPDATE counters SET value = value + 1 WHERE name = 'delivery_number'`),
        db
          .prepare(
            `INSERT INTO order_deliveries (id, delivery_number, order_id, status, observations, has_incident,
               created_by_user_id, delivered_by_user_id, created_at, updated_at, delivered_at)
             SELECT ?, 'ENT-' || printf('%06d', value), ?, 'delivered', ?, 0, ?, ?, ?, ?, ?
             FROM counters WHERE name = 'delivery_number'`,
          )
          .bind(deliveryId, order.id, note, actorUserId, actorUserId, now, now, now),
        db
          .prepare(
            `INSERT INTO order_delivery_events (id, delivery_id, event_type, status_before, status_after, actor_user_id, notes, created_at)
             SELECT ?, d.id, 'registered', NULL, 'pending', ?, ?, ?
             FROM order_deliveries d
             JOIN orders o ON o.id = d.order_id
             WHERE d.id = ? AND d.status = 'delivered' AND o.status = 'fulfilled'`,
          )
          .bind(newId("dle"), actorUserId, "Entrega registrada automaticamente desde la orden", now, deliveryId),
        db
          .prepare(
            `INSERT INTO order_delivery_events (id, delivery_id, event_type, status_before, status_after, actor_user_id, notes, created_at)
             SELECT ?, d.id, 'delivered', 'pending', 'delivered', ?, ?, ?
             FROM order_deliveries d
             JOIN orders o ON o.id = d.order_id
             WHERE d.id = ? AND d.status = 'delivered' AND o.status = 'fulfilled'`,
          )
          .bind(newId("dle"), actorUserId, note, now, deliveryId),
      ]);
    } catch (err) {
      const current = await db.prepare(`SELECT * FROM order_deliveries WHERE order_id = ?`).bind(order.id).first<any>();
      if (!current) {
        if (String(err).includes("order_deliveries requires a paid order")) {
          throw new ApiError(400, "Solo se puede entregar una orden pagada");
        }
        throw err;
      }
      existing = current;
    }

    if (results) {
      // El INSERT de la entrega dispara el trigger que marca la orden fulfilled y
      // D1 puede contar esa fila en meta.changes; se exige >= 1 y luego se verifica
      // expresamente el estado persistido y la bitacora completa.
      if (
        batchChanges(results[0]) < 1 ||
        batchChanges(results[1]) < 1 ||
        batchChanges(results[2]) !== 1 ||
        batchChanges(results[3]) !== 1
      ) {
        throw new ApiError(409, "No se pudo registrar la entrega de compatibilidad");
      }
      await verifyOrderAndDeliveryState(db, deliveryId, { deliveryStatus: "delivered", orderStatus: "fulfilled" });
      const createdEvents = await db
        .prepare(`SELECT event_type FROM order_delivery_events WHERE delivery_id = ? ORDER BY rowid ASC`)
        .bind(deliveryId)
        .all<any>();
      const eventTypes = (createdEvents.results ?? []).map((ev) => ev.event_type).join(",");
      if (eventTypes !== "registered,delivered") {
        throw new ApiError(500, "No se pudo verificar la bitacora de la entrega de compatibilidad");
      }
      const created = await db
        .prepare(`SELECT delivery_number FROM order_deliveries WHERE id = ?`)
        .bind(deliveryId)
        .first<any>();
      const deliveryNumber = created?.delivery_number ?? deliveryId;
      await audit(db, actorUserId, "delivery.create", "order_deliveries", deliveryId, {
        after: {
          delivery_number: deliveryNumber,
          order_id: order.id,
          order_number: order.order_number,
          status: "delivered",
          legacy_order_fulfill: true,
        },
      });
      await audit(db, actorUserId, "delivery.confirm", "order_deliveries", deliveryId, {
        before: { status: "pending", order_status: order.status },
        after: { status: "delivered", order_status: "fulfilled" },
        metadata: { delivery_number: deliveryNumber, order_number: order.order_number, legacy_order_fulfill: true },
      });
      await notify(
        db,
        "delivery_confirmed",
        "Entrega confirmada",
        `Orden ${order.order_number}: entregada con registro ${deliveryNumber}.`,
        { severity: "important", entity_type: "order_deliveries", entity_id: deliveryId },
      );
      return { confirmed: true, deliveryId };
    }
  }

  if (existing.status === "delivered") {
    const orderState = await db.prepare(`SELECT status FROM orders WHERE id = ?`).bind(order.id).first<any>();
    if (orderState?.status !== "fulfilled") {
      throw new ApiError(409, "La entrega ya fue confirmada pero la orden no figura como entregada");
    }
    return { confirmed: false, deliveryId: existing.id };
  }
  if (existing.status === "pending") {
    throw new ApiError(400, "La orden tiene una entrega pendiente; registre la preparacion y confirme la entrega desde Entregas");
  }
  if (existing.status !== "preparing" && existing.status !== "dispatched") {
    throw new ApiError(400, "La entrega no admite confirmacion en su estado actual");
  }

  const result = await confirmDeliveryRecord(
    db,
    existing.id,
    actorUserId,
    "Entrega confirmada desde la orden (flujo compatible)",
  );
  if (!result.idempotent) {
    await audit(db, actorUserId, "delivery.confirm", "order_deliveries", existing.id, {
      before: { status: existing.status, order_status: order.status },
      after: { status: "delivered", order_status: "fulfilled" },
      metadata: {
        delivery_number: existing.delivery_number,
        order_number: order.order_number,
        legacy_order_fulfill: true,
      },
    });
    await notify(
      db,
      "delivery_confirmed",
      "Entrega confirmada",
      `Entrega ${existing.delivery_number} de la orden ${order.order_number} confirmada; orden marcada como entregada.`,
      { severity: "important", entity_type: "order_deliveries", entity_id: existing.id },
    );
  }
  return { confirmed: !result.idempotent, deliveryId: existing.id };
}

export const deliveryRoutes = new Hono<AppEnv>();
deliveryRoutes.use("/orders/:id/deliveries", requireAuth);
deliveryRoutes.use("/deliveries", requireAuth);
deliveryRoutes.use("/deliveries/*", requireAuth);

deliveryRoutes.get("/deliveries", requirePerm("deliveries.read"), async (c) => {
  const status = String(c.req.query("status") ?? "").trim();
  const group = String(c.req.query("group") ?? "").trim();
  const q = String(c.req.query("q") ?? "").trim();
  const clauses: string[] = ["1 = 1"];
  const params: any[] = [];
  if (status) {
    if (!DELIVERY_STATUSES.has(status)) throw new ApiError(400, "Estado de entrega invalido");
    clauses.push("d.status = ?");
    params.push(status);
  } else if (group === "open" || group === "pending") {
    clauses.push("d.status <> 'delivered'");
  } else if (group === "completed" || group === "delivered") {
    clauses.push("d.status = 'delivered'");
  }
  if (q) {
    clauses.push("(d.delivery_number LIKE ? OR o.order_number LIKE ? OR c.ci LIKE ? OR c.first_name LIKE ? OR c.last_name LIKE ? OR c.phone LIKE ?)");
    const like = `%${q}%`;
    params.push(like, like, like, like, like, like);
  }
  const rows = await c.env.DB.prepare(
    `${DELIVERY_SELECT} WHERE ${clauses.join(" AND ")} ORDER BY d.created_at DESC, d.id DESC LIMIT 200`,
  )
    .bind(...params)
    .all<any>();
  return c.json({ deliveries: rows.results ?? [] });
});

deliveryRoutes.get("/deliveries/:id", requirePerm("deliveries.read"), async (c) => {
  const detail = await loadDeliveryDetail(c.env.DB, c.req.param("id"));
  if (!detail.delivery) throw new ApiError(404, "Entrega no encontrada");
  return c.json(detail);
});

deliveryRoutes.post("/orders/:id/deliveries", requirePerm("deliveries.write"), async (c) => {
  const orderId = c.req.param("id");
  const order = await c.env.DB.prepare(
    `SELECT o.*, c.ci AS customer_ci, c.first_name AS customer_first_name, c.last_name AS customer_last_name
     FROM orders o JOIN customers c ON c.id = o.customer_id WHERE o.id = ?`,
  )
    .bind(orderId)
    .first<any>();
  if (!order) throw new ApiError(404, "Orden no encontrada");
  if (order.status !== "paid") {
    throw new ApiError(400, "Solo se puede registrar una entrega para una orden pagada");
  }
  const existing = await c.env.DB.prepare(
    `SELECT id, delivery_number, status FROM order_deliveries WHERE order_id = ? LIMIT 1`,
  )
    .bind(orderId)
    .first<any>();
  if (existing) throw new ApiError(409, "Esta orden ya tiene una entrega registrada");

  const body = await readJsonBody(c.req.raw);
  const observations = optionalText(body.observations ?? body.notes, 500);
  const deliveryId = newId("dlv");
  const now = nowIso();
  const actorUserId = c.get("user").id;

  let results: any[];
  try {
    results = await c.env.DB.batch([
      c.env.DB.prepare(`UPDATE counters SET value = value + 1 WHERE name = 'delivery_number'`),
      c.env.DB.prepare(
        `INSERT INTO order_deliveries (id, delivery_number, order_id, status, observations, has_incident,
           created_by_user_id, created_at, updated_at)
         SELECT ?, 'ENT-' || printf('%06d', value), ?, 'pending', ?, 0, ?, ?, ?
         FROM counters WHERE name = 'delivery_number'`,
      ).bind(deliveryId, orderId, observations, actorUserId, now, now),
      c.env.DB.prepare(
        `INSERT INTO order_delivery_events (id, delivery_id, event_type, status_before, status_after, actor_user_id, notes, created_at)
         SELECT ?, d.id, 'registered', NULL, 'pending', ?, ?, ?
         FROM order_deliveries d
         JOIN orders o ON o.id = d.order_id
         WHERE d.id = ? AND d.status = 'pending' AND o.status = 'paid'`,
      ).bind(newId("dle"), actorUserId, observations ?? "Entrega registrada", now, deliveryId),
    ]);
  } catch (err) {
    const concurrent = await c.env.DB.prepare(
      `SELECT id FROM order_deliveries WHERE order_id = ? LIMIT 1`,
    )
      .bind(orderId)
      .first<any>();
    if (concurrent) throw new ApiError(409, "Esta orden ya tiene una entrega registrada");
    if (String(err).includes("order_deliveries requires a paid order")) {
      throw new ApiError(400, "Solo se puede registrar una entrega para una orden pagada");
    }
    throw err;
  }

  if (batchChanges(results[0]) !== 1 || batchChanges(results[1]) !== 1 || batchChanges(results[2]) !== 1) {
    throw new ApiError(500, "No se pudo registrar la entrega ni su evento inicial");
  }
  const detail = await loadDeliveryDetail(c.env.DB, deliveryId);
  if (!detail.delivery) throw new ApiError(500, "No se pudo verificar la entrega registrada");

  await audit(c.env.DB, actorUserId, "delivery.create", "order_deliveries", deliveryId, {
    after: {
      delivery_number: detail.delivery.delivery_number,
      order_id: orderId,
      order_number: order.order_number,
      status: "pending",
      observations,
    },
  });
  await notify(
    c.env.DB,
    "delivery_created",
    "Entrega registrada",
    `Entrega ${detail.delivery.delivery_number} para la orden ${order.order_number}: pendiente de preparacion.`,
    { severity: "info", entity_type: "order_deliveries", entity_id: deliveryId },
  );
  return c.json({ ok: true, ...detail }, 201);
});

deliveryRoutes.post("/deliveries/:id/prepare", requirePerm("deliveries.write"), async (c) => {
  const delivery = await getDeliveryForAction(c.env.DB, c.req.param("id"));
  if (delivery.status === "preparing") {
    assertOrderPaidForDelivery(delivery);
    const detail = await loadDeliveryDetail(c.env.DB, delivery.id);
    return c.json({ ok: true, ...detail });
  }
  if (delivery.status !== "pending") {
    throw new ApiError(400, "Solo se puede registrar la preparacion de una entrega pendiente");
  }
  assertOrderPaidForDelivery(delivery);
  const body = await readJsonBody(c.req.raw);
  const notes = optionalText(body.notes ?? body.observations, 500);
  const now = nowIso();
  const actorUserId = c.get("user").id;

  let results: any[];
  try {
    results = await c.env.DB.batch([
      c.env.DB.prepare(
        `UPDATE order_deliveries
         SET status = 'preparing', prepared_by_user_id = ?, prepared_at = ?,
             observations = COALESCE(?, observations), updated_at = ?
         WHERE id = ? AND status = 'pending'
           AND EXISTS (SELECT 1 FROM orders WHERE id = order_deliveries.order_id AND status = 'paid')`,
      ).bind(actorUserId, now, notes, now, delivery.id),
      c.env.DB.prepare(
        `INSERT INTO order_delivery_events (id, delivery_id, event_type, status_before, status_after, actor_user_id, notes, created_at)
         SELECT ?, d.id, 'preparing', 'pending', 'preparing', ?, ?, ?
         FROM order_deliveries d
         JOIN orders o ON o.id = d.order_id
         WHERE d.id = ? AND d.status = 'preparing' AND d.prepared_at = ? AND o.status = 'paid'`,
      ).bind(newId("dle"), actorUserId, notes ?? "Preparacion registrada", now, delivery.id, now),
    ]);
  } catch (err) {
    const current = await getDeliveryForAction(c.env.DB, delivery.id);
    if (current.status === "preparing" && current.order_status === "paid") {
      const detail = await loadDeliveryDetail(c.env.DB, delivery.id);
      return c.json({ ok: true, ...detail });
    }
    if (current.order_status !== "paid") assertOrderPaidForDelivery(current);
    throw err;
  }

  if (batchChanges(results[0]) === 0) {
    const current = await getDeliveryForAction(c.env.DB, delivery.id);
    if (current.status === "preparing" && current.order_status === "paid") {
      const detail = await loadDeliveryDetail(c.env.DB, delivery.id);
      return c.json({ ok: true, ...detail });
    }
    throw new ApiError(409, "La entrega cambio de estado; recargue e intente nuevamente");
  }
  if (batchChanges(results[0]) !== 1 || batchChanges(results[1]) !== 1) {
    throw new ApiError(500, "No se pudo registrar la preparacion completa de la entrega");
  }

  await audit(c.env.DB, actorUserId, "delivery.prepare", "order_deliveries", delivery.id, {
    before: { status: "pending", order_status: delivery.order_status },
    after: { status: "preparing", order_status: delivery.order_status },
    metadata: { delivery_number: delivery.delivery_number, order_number: delivery.order_number, notes },
  });
  await notify(
    c.env.DB,
    "delivery_prepared",
    "Entrega en preparacion",
    `Entrega ${delivery.delivery_number} de la orden ${delivery.order_number}: preparacion registrada.`,
    { severity: "info", entity_type: "order_deliveries", entity_id: delivery.id },
  );
  const detail = await loadDeliveryDetail(c.env.DB, delivery.id);
  return c.json({ ok: true, ...detail });
});

deliveryRoutes.post("/deliveries/:id/dispatch", requirePerm("deliveries.write"), async (c) => {
  const delivery = await getDeliveryForAction(c.env.DB, c.req.param("id"));
  if (delivery.status === "dispatched") {
    assertOrderPaidForDelivery(delivery);
    const detail = await loadDeliveryDetail(c.env.DB, delivery.id);
    return c.json({ ok: true, ...detail });
  }
  if (delivery.status === "pending") {
    throw new ApiError(400, "Debe registrar la preparacion antes de despachar la entrega");
  }
  if (delivery.status === "delivered") {
    throw new ApiError(400, "La entrega ya fue confirmada");
  }
  if (delivery.status !== "preparing") {
    throw new ApiError(400, "Solo se puede despachar una entrega en preparacion");
  }
  assertOrderPaidForDelivery(delivery);
  const body = await readJsonBody(c.req.raw);
  const notes = optionalText(body.notes ?? body.observations, 500);
  const now = nowIso();
  const actorUserId = c.get("user").id;

  let results: any[];
  try {
    results = await c.env.DB.batch([
      c.env.DB.prepare(
        `UPDATE order_deliveries
         SET status = 'dispatched', dispatched_by_user_id = ?, dispatched_at = ?,
             observations = COALESCE(?, observations), updated_at = ?
         WHERE id = ? AND status = 'preparing'
           AND EXISTS (SELECT 1 FROM orders WHERE id = order_deliveries.order_id AND status = 'paid')`,
      ).bind(actorUserId, now, notes, now, delivery.id),
      c.env.DB.prepare(
        `INSERT INTO order_delivery_events (id, delivery_id, event_type, status_before, status_after, actor_user_id, notes, created_at)
         SELECT ?, d.id, 'dispatched', 'preparing', 'dispatched', ?, ?, ?
         FROM order_deliveries d
         JOIN orders o ON o.id = d.order_id
         WHERE d.id = ? AND d.status = 'dispatched' AND d.dispatched_at = ? AND o.status = 'paid'`,
      ).bind(newId("dle"), actorUserId, notes ?? "Despacho registrado", now, delivery.id, now),
    ]);
  } catch (err) {
    const current = await getDeliveryForAction(c.env.DB, delivery.id);
    if (current.status === "dispatched" && current.order_status === "paid") {
      const detail = await loadDeliveryDetail(c.env.DB, delivery.id);
      return c.json({ ok: true, ...detail });
    }
    if (current.order_status !== "paid") assertOrderPaidForDelivery(current);
    throw err;
  }

  if (batchChanges(results[0]) === 0) {
    const current = await getDeliveryForAction(c.env.DB, delivery.id);
    if (current.status === "dispatched" && current.order_status === "paid") {
      const detail = await loadDeliveryDetail(c.env.DB, delivery.id);
      return c.json({ ok: true, ...detail });
    }
    throw new ApiError(409, "La entrega cambio de estado; recargue e intente nuevamente");
  }
  if (batchChanges(results[0]) !== 1 || batchChanges(results[1]) !== 1) {
    throw new ApiError(500, "No se pudo registrar el despacho completo de la entrega");
  }

  await audit(c.env.DB, actorUserId, "delivery.dispatch", "order_deliveries", delivery.id, {
    before: { status: "preparing", order_status: delivery.order_status },
    after: { status: "dispatched", order_status: delivery.order_status },
    metadata: { delivery_number: delivery.delivery_number, order_number: delivery.order_number, notes },
  });
  await notify(
    c.env.DB,
    "delivery_dispatched",
    "Entrega despachada",
    `Entrega ${delivery.delivery_number} de la orden ${delivery.order_number}: despacho registrado.`,
    { severity: "important", entity_type: "order_deliveries", entity_id: delivery.id },
  );
  const detail = await loadDeliveryDetail(c.env.DB, delivery.id);
  return c.json({ ok: true, ...detail });
});

deliveryRoutes.post("/deliveries/:id/confirm", requirePerm("deliveries.write"), async (c) => {
  const deliveryId = c.req.param("id");
  const current = await getDeliveryForAction(c.env.DB, deliveryId);
  // Si ya fue confirmada, no hace falta leer un cuerpo nuevo para el reintento.
  if (current.status === "delivered") {
    const detail = await confirmDeliveryRecord(c.env.DB, deliveryId, c.get("user").id, null);
    const persisted = await loadDeliveryDetail(c.env.DB, deliveryId);
    if (detail.idempotent) return c.json({ ok: true, ...persisted });
  } else {
    const body = await readJsonBody(c.req.raw);
    const notes = optionalText(body.notes ?? body.observations, 500);
    const result = await confirmDeliveryRecord(c.env.DB, deliveryId, c.get("user").id, notes);
    if (!result.idempotent) {
      await audit(c.env.DB, c.get("user").id, "delivery.confirm", "order_deliveries", deliveryId, {
        before: { status: current.status, order_status: current.order_status },
        after: { status: "delivered", order_status: "fulfilled" },
        metadata: {
          delivery_number: current.delivery_number,
          order_number: current.order_number,
          notes,
        },
      });
      await notify(
        c.env.DB,
        "delivery_confirmed",
        "Entrega confirmada",
        `Entrega ${current.delivery_number} de la orden ${current.order_number} confirmada; orden marcada como entregada.`,
        { severity: "important", entity_type: "order_deliveries", entity_id: current.id },
      );
    }
    const detail = await loadDeliveryDetail(c.env.DB, deliveryId);
    return c.json({ ok: true, ...detail });
  }
  const detail = await loadDeliveryDetail(c.env.DB, deliveryId);
  return c.json({ ok: true, ...detail });
});

deliveryRoutes.post("/deliveries/:id/events", requirePerm("deliveries.write"), async (c) => {
  const delivery = await getDeliveryForAction(c.env.DB, c.req.param("id"));
  const body = await readJsonBody(c.req.raw);
  const eventType = String(body.event_type ?? "").trim();
  if (!EVENT_TYPES.has(eventType)) {
    throw new ApiError(400, "event_type invalido (observation|incident)");
  }
  const notes = requireText(body.notes, "notes", 1000);
  const now = nowIso();
  const actorUserId = c.get("user").id;

  const results = await c.env.DB.batch([
    c.env.DB.prepare(
      `UPDATE order_deliveries
       SET observations = ?, has_incident = CASE WHEN ? = 'incident' THEN 1 ELSE has_incident END, updated_at = ?
       WHERE id = ?`,
    ).bind(notes, eventType, now, delivery.id),
    c.env.DB.prepare(
      `INSERT INTO order_delivery_events (id, delivery_id, event_type, status_before, status_after, actor_user_id, notes, created_at)
       SELECT ?, d.id, ?, ?, ?, ?, ?, ?
       FROM order_deliveries d
       WHERE d.id = ?`,
    ).bind(newId("dle"), eventType, delivery.status, delivery.status, actorUserId, notes, now, delivery.id),
  ]);
  if (batchChanges(results[0]) !== 1 || batchChanges(results[1]) !== 1) {
    throw new ApiError(500, "No se pudo registrar el evento de la entrega");
  }

  await audit(c.env.DB, actorUserId, `delivery.${eventType}`, "order_deliveries", delivery.id, {
    before: { status: delivery.status, has_incident: Number(delivery.has_incident) },
    after: { status: delivery.status, has_incident: eventType === "incident" ? 1 : Number(delivery.has_incident) },
    metadata: { delivery_number: delivery.delivery_number, order_number: delivery.order_number, notes },
  });
  if (eventType === "incident") {
    await notify(
      c.env.DB,
      "delivery_incident",
      "Incidencia en entrega",
      `Entrega ${delivery.delivery_number} de la orden ${delivery.order_number}: ${notes}`,
      { severity: "warning", entity_type: "order_deliveries", entity_id: delivery.id },
    );
  }
  const detail = await loadDeliveryDetail(c.env.DB, delivery.id);
  return c.json({ ok: true, ...detail });
});
