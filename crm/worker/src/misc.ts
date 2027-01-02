import { Hono } from "hono";
import { requireAnyPerm, requireAuth, requirePerm } from "./auth";
import { ApiError, AppEnv, audit, auditStrict, nowIso, readJsonBody, safeJson } from "./util";
import { processExpirations } from "./sales";
import { getOpenCashSession } from "./util";

export const notificationRoutes = new Hono<AppEnv>();
notificationRoutes.use("*", requireAuth);

notificationRoutes.get("/", requirePerm("notifications.read"), async (c) => {
  await processExpirations(c.env.DB);
  const status = String(c.req.query("status") ?? "").trim();
  const clauses = ["1 = 1"];
  const params: any[] = [];
  if (status && ["new", "read", "archived"].includes(status)) {
    clauses.push("status = ?");
    params.push(status);
  }
  const rows = await c.env.DB.prepare(`SELECT * FROM notifications WHERE ${clauses.join(" AND ")} ORDER BY created_at DESC LIMIT 200`)
    .bind(...params)
    .all();
  const counts = await c.env.DB.prepare(
    `SELECT
       SUM(CASE WHEN status = 'new' THEN 1 ELSE 0 END) AS new_count,
       SUM(CASE WHEN status = 'read' THEN 1 ELSE 0 END) AS read_count,
       SUM(CASE WHEN status = 'archived' THEN 1 ELSE 0 END) AS archived_count
     FROM notifications`,
  ).first<any>();
  return c.json({ notifications: rows.results ?? [], counts: counts ?? {} });
});

notificationRoutes.patch("/:id", requirePerm("notifications.write"), async (c) => {
  const id = c.req.param("id");
  const existing = await c.env.DB.prepare(`SELECT * FROM notifications WHERE id = ?`).bind(id).first<any>();
  if (!existing) throw new ApiError(404, "Notificacion no encontrada");
  const body = await readJsonBody(c.req.raw);
  const status = String(body.status ?? "");
  if (!["new", "read", "archived"].includes(status)) throw new ApiError(400, "Estado invalido (new|read|archived)");
  const now = nowIso();
  await c.env.DB.prepare(`UPDATE notifications SET status = ?, read_at = ?, archived_at = ? WHERE id = ?`)
    .bind(status, status === "read" ? (existing.read_at ?? now) : status === "new" ? null : existing.read_at, status === "archived" ? now : null, id)
    .run();
  await audit(c.env.DB, c.get("user").id, "notification.status", "notifications", id, {
    before: { status: existing.status },
    after: { status },
  });
  const updated = await c.env.DB.prepare(`SELECT * FROM notifications WHERE id = ?`).bind(id).first();
  return c.json({ ok: true, notification: updated });
});

export const auditRoutes = new Hono<AppEnv>();
auditRoutes.use("*", requireAuth);

auditRoutes.get("/", requirePerm("audit.read"), async (c) => {
  const limit = Math.max(1, Math.min(Number(c.req.query("limit") ?? 100) || 100, 500));
  const entityType = String(c.req.query("entity_type") ?? "").trim().slice(0, 80);
  const clauses = ["1 = 1"];
  const params: any[] = [];
  if (entityType) { clauses.push("a.entity_type = ?"); params.push(entityType); }
  params.push(limit);
  const rows = await c.env.DB.prepare(
    `SELECT a.*, u.first_name || ' ' || u.last_name AS actor_name
     FROM audit_logs a LEFT JOIN users u ON u.id = a.actor_user_id
     WHERE ${clauses.join(" AND ")} ORDER BY a.created_at DESC LIMIT ?`,
  )
    .bind(...params)
    .all();
  // Trazabilidad de consultas al registro de auditoria (fail-closed, sin secretos).
  await auditStrict(c.env.DB, c.get("user").id, "audit.read", "audit_logs", c.get("user").id, {
    metadata: { limit, entity_type: entityType || null },
  });
  return c.json({ logs: rows.results ?? [] });
});

export const settingsRoutes = new Hono<AppEnv>();
settingsRoutes.use("*", requireAuth);

settingsRoutes.get("/", requirePerm("settings.manage"), async (c) => {
  const rows = await c.env.DB.prepare(`SELECT * FROM app_settings ORDER BY key`).all<any>();
  const settings: Record<string, unknown> = {};
  for (const r of rows.results ?? []) {
    try { settings[r.key] = JSON.parse(r.value_json); } catch { settings[r.key] = r.value_json; }
  }
  return c.json({ settings });
});

settingsRoutes.put("/:key", requirePerm("settings.manage"), async (c) => {
  const key = c.req.param("key");
  if (!/^[a-zA-Z0-9_.-]{1,80}$/.test(key)) throw new ApiError(400, "Clave invalida");
  const body = await readJsonBody(c.req.raw);
  const value = body.value !== undefined ? body.value : body;
  if (key === "cash.auto_close_hour") {
    const hour = Number(value);
    if (!Number.isInteger(hour) || hour < 1 || hour > 23) {
      throw new ApiError(400, "cash.auto_close_hour debe ser un entero entre 1 y 23");
    }
  }
  const now = nowIso();
  await c.env.DB.prepare(
    `INSERT INTO app_settings (key, value_json, updated_at, updated_by_user_id) VALUES (?, ?, ?, ?)
     ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json, updated_at = excluded.updated_at, updated_by_user_id = excluded.updated_by_user_id`,
  )
    .bind(key, safeJson(value) ?? "null", now, c.get("user").id)
    .run();
  await audit(c.env.DB, c.get("user").id, "settings.update", "app_settings", key, { after: { value } });
  return c.json({ ok: true, key, value });
});

export const dashboardRoutes = new Hono<AppEnv>();
dashboardRoutes.use("*", requireAuth, requireAnyPerm(["customers.read", "sales.read"]));

dashboardRoutes.get("/", async (c) => {
  await processExpirations(c.env.DB);
  const db = c.env.DB;
  const customers = await db.prepare(`SELECT count(*) AS n FROM customers WHERE deleted_at IS NULL AND status = 'active'`).first<any>();
  const products = await db.prepare(`SELECT count(*) AS n FROM products WHERE status = 'active'`).first<any>();
  const variants = await db.prepare(`SELECT count(*) AS n FROM product_variants WHERE active = 1`).first<any>();
  const lowStock = await db.prepare(
    `SELECT count(*) AS n FROM product_variants v JOIN products p ON p.id = v.product_id
     WHERE v.active = 1 AND p.status = 'active' AND v.stock_qty <= v.min_stock`,
  ).first<any>();
  const todayStart = new Date();
  todayStart.setUTCHours(0, 0, 0, 0);
  const ordersToday = await db.prepare(
    `SELECT count(*) AS n, COALESCE(SUM(total_bob), 0) AS total FROM orders
     WHERE created_at >= ? AND status NOT IN ('cancelled','expired','draft')`,
  ).bind(todayStart.toISOString()).first<any>();
  const pendingPayments = await db.prepare(`SELECT count(*) AS n, COALESCE(SUM(amount_bob), 0) AS total FROM payments WHERE status = 'received'`).first<any>();
  const unread = await db.prepare(`SELECT count(*) AS n FROM notifications WHERE status = 'new'`).first<any>();
  const clubMembers = await db.prepare(`SELECT count(*) AS n FROM club_members WHERE status = 'active'`).first<any>();
  const cash = await getOpenCashSession(db);
  const recentOrders = await db.prepare(
    `SELECT o.id, o.order_number, o.status, o.total_bob, o.created_at, c.first_name, c.last_name
     FROM orders o JOIN customers c ON c.id = o.customer_id ORDER BY o.created_at DESC LIMIT 8`,
  ).all();
  return c.json({
    customers_active: Number(customers?.n ?? 0),
    products_active: Number(products?.n ?? 0),
    variants_total: Number(variants?.n ?? 0),
    low_stock_count: Number(lowStock?.n ?? 0),
    orders_today_count: Number(ordersToday?.n ?? 0),
    orders_today_total_bob: Number(ordersToday?.total ?? 0),
    pending_payments_count: Number(pendingPayments?.n ?? 0),
    pending_payments_total_bob: Number(pendingPayments?.total ?? 0),
    unread_notifications: Number(unread?.n ?? 0),
    club_members_active: Number(clubMembers?.n ?? 0),
    cash_open: Boolean(cash),
    cash_session: cash ?? null,
    recent_orders: recentOrders.results ?? [],
  });
});
