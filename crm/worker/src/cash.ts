import { Hono } from "hono";
import { requireAuth, requirePerm } from "./auth";
import { ApiError, AppEnv, asInt, audit, getOpenCashSession, newId, notify, nowIso, optionalText, readJsonBody } from "./util";

type Db = D1Database;

// Hora oficial de cierre de caja (22:00). Bolivia no tiene horario de verano (UTC-4).
const BUSINESS_UTC_OFFSET_MINUTES = -240;
const DEFAULT_AUTO_CLOSE_HOUR = 22;

async function getAutoCloseHour(db: Db): Promise<number> {
  const row = await db.prepare(`SELECT value_json FROM app_settings WHERE key = 'cash.auto_close_hour'`).first<any>();
  if (!row) return DEFAULT_AUTO_CLOSE_HOUR;
  let value: unknown;
  try {
    value = JSON.parse(row.value_json);
  } catch {
    value = row.value_json;
  }
  const n = Number(value);
  if (!Number.isInteger(n) || n < 1 || n > 23) return DEFAULT_AUTO_CLOSE_HOUR;
  return n;
}

function localHourFor(now: Date): number {
  // Desplazar el reloj a la hora local del negocio (UTC-4) y leer la hora UTC.
  return new Date(now.getTime() + BUSINESS_UTC_OFFSET_MINUTES * 60000).getUTCHours();
}

/**
 * Cierra automáticamente la caja abierta cuando la hora local del negocio alcanza
 * la hora configurada (por defecto 22:00). A partir de esa hora no se permite abrir
 * una caja nueva hasta el día siguiente. El cierre automático no simula conteo
 * físico: deja expected_amount_bob calculado y closing_counted_bob / difference_bob
 * en NULL hasta la conciliación.
 */
export async function processCashAutoClose(
  db: Db,
  now = new Date(),
): Promise<{ closed: boolean; sessionId?: string; expectedAmount?: number; closeHour: number }> {
  const closeHour = await getAutoCloseHour(db);
  if (localHourFor(now) < closeHour) return { closed: false, closeHour };

  const session = await getOpenCashSession(db);
  if (!session) return { closed: false, closeHour };

  const summary = await sessionSummary(db, session.id);
  const expected = Number(session.opening_amount_bob) + summary.income_cash - summary.expense_cash;
  const nowValue = now.toISOString();
  const note = `Cierre automático ${String(closeHour).padStart(2, "0")}:00; conteo físico pendiente.`;
  const res = await db
    .prepare(
      `UPDATE cash_sessions
       SET status = 'closed', closed_by_user_id = NULL, closing_counted_bob = NULL, expected_amount_bob = ?, difference_bob = NULL,
           notes = CASE WHEN notes IS NULL OR TRIM(notes) = '' THEN ? ELSE notes || ' | ' || ? END,
           closed_at = ?
       WHERE id = ? AND status = 'open'`,
    )
    .bind(expected, note, note, nowValue, session.id)
    .run();
  if (!res.meta || Number(res.meta.changes ?? 0) === 0) return { closed: false, closeHour };
  await notify(
    db,
    "cash_auto_closed",
    `Cierre automático de caja (${String(closeHour).padStart(2, "0")}:00)`,
    `La caja abierta el ${session.opened_at} se cerró automáticamente. Efectivo esperado: Bs ${expected}. Conteo físico pendiente de conciliación.`,
    { severity: "important", entity_type: "cash_sessions", entity_id: session.id },
  );
  await audit(db, null, "cash.auto_close", "cash_sessions", session.id, {
    after: { expected, counted: null, difference: null, auto: true, close_hour: closeHour, closed_at: nowValue },
  });
  return { closed: true, sessionId: session.id, expectedAmount: expected, closeHour };
}

async function sessionSummary(db: Db, sessionId: string) {
  const rows = await db.prepare(
    `SELECT method, movement_type, COALESCE(SUM(amount_bob), 0) AS total
     FROM cash_movements WHERE cash_session_id = ? GROUP BY method, movement_type`,
  )
    .bind(sessionId)
    .all<any>();
  let incomeCash = 0;
  let expenseCash = 0;
  let incomeQr = 0;
  let expenseQr = 0;
  for (const r of rows.results ?? []) {
    const total = Number(r.total);
    if (r.movement_type === "income" && r.method === "cash") incomeCash += total;
    if (r.movement_type === "expense" && r.method === "cash") expenseCash += total;
    if (r.movement_type === "income" && r.method === "qr") incomeQr += total;
    if (r.movement_type === "expense" && r.method === "qr") expenseQr += total;
  }
  return { income_cash: incomeCash, expense_cash: expenseCash, income_qr: incomeQr, expense_qr: expenseQr };
}

export const cashRoutes = new Hono<AppEnv>();
cashRoutes.use("*", requireAuth);

cashRoutes.get("/current", requirePerm("cash.read"), async (c) => {
  await processCashAutoClose(c.env.DB);
  const session = await getOpenCashSession(c.env.DB);
  if (!session) return c.json({ session: null, movements: [], totals: null });
  const movements = await c.env.DB.prepare(
    `SELECT m.*, u.first_name || ' ' || u.last_name AS created_by_name
     FROM cash_movements m LEFT JOIN users u ON u.id = m.created_by_user_id
     WHERE m.cash_session_id = ? ORDER BY m.created_at DESC`,
  )
    .bind(session.id)
    .all<any>();
  const summary = await sessionSummary(c.env.DB, session.id);
  const expected = Number(session.opening_amount_bob) + summary.income_cash - summary.expense_cash;
  return c.json({
    session,
    movements: movements.results ?? [],
    totals: { ...summary, expected_cash: expected, total_income: summary.income_cash + summary.income_qr, total_expense: summary.expense_cash + summary.expense_qr },
  });
});

cashRoutes.get("/sessions", requirePerm("cash.read"), async (c) => {
  await processCashAutoClose(c.env.DB);
  const rows = await c.env.DB.prepare(
    `SELECT s.*, uo.first_name || ' ' || uo.last_name AS opened_by_name, uc.first_name || ' ' || uc.last_name AS closed_by_name,
            CASE WHEN s.status = 'closed' AND s.closed_by_user_id IS NULL THEN 1 ELSE 0 END AS auto_closed
     FROM cash_sessions s
     LEFT JOIN users uo ON uo.id = s.opened_by_user_id
     LEFT JOIN users uc ON uc.id = s.closed_by_user_id
     ORDER BY s.opened_at DESC LIMIT 100`,
  ).all();
  return c.json({ sessions: rows.results ?? [] });
});

cashRoutes.post("/auto-close/process", requirePerm("cash.write"), async (c) => {
  const result = await processCashAutoClose(c.env.DB);
  return c.json({ ok: true, ...result });
});

cashRoutes.post("/open", requirePerm("cash.write"), async (c) => {
  await processCashAutoClose(c.env.DB);
  const existing = await getOpenCashSession(c.env.DB);
  if (existing) throw new ApiError(409, "Ya existe una caja abierta");
  const closeHour = await getAutoCloseHour(c.env.DB);
  if (localHourFor(new Date()) >= closeHour) {
    throw new ApiError(409, `La caja se cierra automáticamente a las ${String(closeHour).padStart(2, "0")}:00 (hora de Bolivia); no se puede abrir una nueva sesión hasta el día siguiente`);
  }
  const body = await readJsonBody(c.req.raw);
  const opening = body.opening_amount_bob !== undefined ? asInt(body.opening_amount_bob, "opening_amount_bob", { min: 0 }) : 0;
  const notes = optionalText(body.notes, 300);
  const id = newId("csh");
  const now = nowIso();
  await c.env.DB.prepare(
    `INSERT INTO cash_sessions (id, opened_by_user_id, status, opening_amount_bob, notes, opened_at) VALUES (?, ?, 'open', ?, ?, ?)`,
  )
    .bind(id, c.get("user").id, opening, notes, now)
    .run();
  await audit(c.env.DB, c.get("user").id, "cash.open", "cash_sessions", id, { after: { opening_amount_bob: opening } });
  const session = await c.env.DB.prepare(`SELECT * FROM cash_sessions WHERE id = ?`).bind(id).first();
  return c.json({ ok: true, session }, 201);
});

cashRoutes.post("/movements", requirePerm("cash.write"), async (c) => {
  const session = await getOpenCashSession(c.env.DB);
  if (!session) throw new ApiError(400, "No hay una caja abierta");
  const body = await readJsonBody(c.req.raw);
  const type = String(body.movement_type ?? "");
  if (!["income", "expense"].includes(type)) throw new ApiError(400, "movement_type invalido (income|expense)");
  const method = body.method === "qr" ? "qr" : "cash";
  const amount = asInt(body.amount_bob, "amount_bob", { min: 1 });
  const category = optionalText(body.category, 60) ?? (type === "expense" ? "gasto_operativo" : "otros_ingresos");
  const description = optionalText(body.description, 300);
  const id = newId("cmv");
  const now = nowIso();
  await c.env.DB.prepare(
    `INSERT INTO cash_movements (id, cash_session_id, movement_type, category, amount_bob, method, description, reference_type, reference_id, created_by_user_id, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, 'manual', ?, ?, ?)`,
  )
    .bind(id, session.id, type, category, amount, method, description, id, c.get("user").id, now)
    .run();
  await audit(c.env.DB, c.get("user").id, "cash.movement", "cash_movements", id, { after: { session_id: session.id, type, method, amount } });
  return c.json({ ok: true, id }, 201);
});

cashRoutes.post("/close", requirePerm("cash.write"), async (c) => {
  const session = await getOpenCashSession(c.env.DB);
  if (!session) throw new ApiError(400, "No hay una caja abierta");
  const body = await readJsonBody(c.req.raw);
  const counted = asInt(body.closing_counted_bob, "closing_counted_bob", { min: 0 });
  const notes = optionalText(body.notes, 300);
  const summary = await sessionSummary(c.env.DB, session.id);
  const expected = Number(session.opening_amount_bob) + summary.income_cash - summary.expense_cash;
  const difference = counted - expected;
  const now = nowIso();
  await c.env.DB.prepare(
    `UPDATE cash_sessions SET status = 'closed', closed_by_user_id = ?, closing_counted_bob = ?, expected_amount_bob = ?, difference_bob = ?, notes = COALESCE(?, notes), closed_at = ? WHERE id = ?`,
  )
    .bind(c.get("user").id, counted, expected, difference, notes, now, session.id)
    .run();
  if (difference !== 0) {
    await notify(c.env.DB, "cash_difference", "Diferencia de caja", `Cierre de caja con diferencia de Bs ${difference} (esperado Bs ${expected}, contado Bs ${counted}).`, {
      severity: "warning",
      entity_type: "cash_sessions",
      entity_id: session.id,
    });
  }
  await audit(c.env.DB, c.get("user").id, "cash.close", "cash_sessions", session.id, {
    after: { expected, counted, difference },
  });
  const closed = await c.env.DB.prepare(`SELECT * FROM cash_sessions WHERE id = ?`).bind(session.id).first();
  return c.json({ ok: true, session: closed, totals: summary });
});

export const reportRoutes = new Hono<AppEnv>();
reportRoutes.use("*", requireAuth);

function dateRange(c: any): { from: string; to: string } {
  const now = new Date();
  const defaultFrom = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString();
  const from = String(c.req.query("from") ?? defaultFrom).trim();
  const toRaw = String(c.req.query("to") ?? "").trim();
  const to = toRaw ? (toRaw.includes("T") ? toRaw : `${toRaw}T23:59:59.999Z`) : new Date().toISOString();
  return { from, to };
}

function csvEscape(v: unknown): string {
  const s = String(v ?? "");
  if (/[",\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

function toCsv(rows: any[], columns: string[]): string {
  const lines = [columns.join(",")];
  for (const r of rows) lines.push(columns.map((col) => csvEscape(r[col])).join(","));
  return lines.join("\r\n");
}

async function buildSummary(db: Db, from: string, to: string) {
  const salesByDay = await db.prepare(
    `SELECT substr(created_at, 1, 10) AS day, COUNT(*) AS orders_count,
            COALESCE(SUM(total_bob), 0) AS total_bob, COALESCE(SUM(amount_paid_verified_bob), 0) AS verified_bob
     FROM orders
     WHERE created_at >= ? AND created_at <= ? AND status NOT IN ('cancelled','expired','draft')
     GROUP BY substr(created_at, 1, 10) ORDER BY day ASC`,
  ).bind(from, to).all<any>();

  const salesByCategory = await db.prepare(
    `SELECT c.code AS category_code, c.name AS category_name, COALESCE(SUM(oi.quantity), 0) AS units,
            COALESCE(SUM(oi.line_total_bob), 0) AS total_bob
     FROM order_items oi
     JOIN orders o ON o.id = oi.order_id
     JOIN products p ON p.id = oi.product_id
     JOIN categories c ON c.id = p.category_id
     WHERE o.created_at >= ? AND o.created_at <= ? AND o.status NOT IN ('cancelled','expired','draft')
     GROUP BY c.code, c.name ORDER BY total_bob DESC`,
  ).bind(from, to).all<any>();

  const paymentsByStatus = await db.prepare(
    `SELECT method, status, COUNT(*) AS count, COALESCE(SUM(amount_bob), 0) AS total_bob
     FROM payments WHERE created_at >= ? AND created_at <= ?
     GROUP BY method, status ORDER BY method, status`,
  ).bind(from, to).all<any>();

  const expenses = await db.prepare(
    `SELECT COALESCE(SUM(amount_bob), 0) AS total_bob, COUNT(*) AS count
     FROM cash_movements WHERE movement_type = 'expense' AND created_at >= ? AND created_at <= ?`,
  ).bind(from, to).first<any>();

  const cashSessions = await db.prepare(
    `SELECT * FROM cash_sessions WHERE opened_at >= ? AND opened_at <= ? AND status = 'closed' ORDER BY opened_at DESC`,
  ).bind(from, to).all<any>();

  const totalsSales = await db.prepare(
    `SELECT COUNT(*) AS orders_count, COALESCE(SUM(total_bob), 0) AS total_sales,
            COALESCE(SUM(amount_paid_verified_bob), 0) AS verified_collected,
            COALESCE(SUM(amount_pending_bob), 0) AS pending_received
     FROM orders WHERE created_at >= ? AND created_at <= ? AND status NOT IN ('cancelled','expired','draft')`,
  ).bind(from, to).first<any>();

  const paymentsTotals = await db.prepare(
    `SELECT
       COALESCE(SUM(CASE WHEN status = 'verified' THEN amount_bob ELSE 0 END), 0) AS verified_total,
       COALESCE(SUM(CASE WHEN status = 'received' THEN amount_bob ELSE 0 END), 0) AS pending_total
     FROM payments WHERE created_at >= ? AND created_at <= ?`,
  ).bind(from, to).first<any>();

  const differences = (cashSessions.results ?? []).reduce((sum: number, s: any) => sum + Number(s.difference_bob ?? 0), 0);

  return {
    range: { from, to },
    totals: {
      ...(totalsSales ?? {}),
      expenses_bob: Number(expenses?.total_bob ?? 0),
      payments_verified_bob: Number(paymentsTotals?.verified_total ?? 0),
      payments_received_unverified_bob: Number(paymentsTotals?.pending_total ?? 0),
      cash_difference_bob: differences,
    },
    sales_by_day: salesByDay.results ?? [],
    sales_by_category: salesByCategory.results ?? [],
    payments_by_status: paymentsByStatus.results ?? [],
    expenses: { total_bob: Number(expenses?.total_bob ?? 0), count: Number(expenses?.count ?? 0) },
    cash_sessions: cashSessions.results ?? [],
  };
}

reportRoutes.get("/summary", requirePerm("reports.read"), async (c) => {
  const { from, to } = dateRange(c);
  const summary = await buildSummary(c.env.DB, from, to);
  return c.json(summary);
});

reportRoutes.get("/export", requirePerm("reports.read"), async (c) => {
  const type = String(c.req.query("type") ?? "sales_by_day");
  const { from, to } = dateRange(c);
  const summary = await buildSummary(c.env.DB, from, to);
  let rows: any[] = [];
  let columns: string[] = [];
  if (type === "sales_by_day") {
    rows = summary.sales_by_day;
    columns = ["day", "orders_count", "total_bob", "verified_bob"];
  } else if (type === "sales_by_category") {
    rows = summary.sales_by_category;
    columns = ["category_code", "category_name", "units", "total_bob"];
  } else if (type === "payments") {
    rows = summary.payments_by_status;
    columns = ["method", "status", "count", "total_bob"];
  } else if (type === "cash_sessions") {
    rows = summary.cash_sessions;
    columns = ["id", "status", "opening_amount_bob", "expected_amount_bob", "closing_counted_bob", "difference_bob", "opened_at", "closed_at"];
  } else {
    throw new ApiError(400, "type invalido (sales_by_day|sales_by_category|payments|cash_sessions)");
  }
  const csv = toCsv(rows, columns);
  await audit(c.env.DB, c.get("user").id, "report.export", "reports", type, {
    metadata: { type, from, to, rows: rows.length },
  });
  return new Response(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="mio-report-${type}-${from.slice(0, 10)}.csv"`,
    },
  });
});
