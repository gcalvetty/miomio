import { Hono } from "hono";
import { requireAuth, requirePerm } from "./auth";
import { loadOrderDetail, processExpirations } from "./sales";
import {
  ApiError,
  AppEnv,
  audit,
  cleanText,
  newId,
  normalizeDigits,
  normalizeEmail,
  nowIso,
  optionalText,
  readJsonBody,
  requireText,
} from "./util";

function normalizeCi(value: unknown): string {
  return String(value ?? "").trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
}

export const customerRoutes = new Hono<AppEnv>();
customerRoutes.use("*", requireAuth);

function serializeCustomer(row: any) {
  if (!row) return null;
  return {
    id: row.id,
    ci: row.ci,
    first_name: row.first_name,
    last_name: row.last_name,
    phone: row.phone,
    phone_secondary: row.phone_secondary ?? null,
    email: row.email ?? null,
    nit: row.nit ?? null,
    status: row.status,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

customerRoutes.get("/", requirePerm("customers.read"), async (c) => {
  const q = String(c.req.query("q") ?? "").trim();
  const status = String(c.req.query("status") ?? "").trim();
  const clauses: string[] = ["deleted_at IS NULL"];
  const params: any[] = [];
  if (status) {
    clauses.push("status = ?");
    params.push(status);
  }
  if (q) {
    const digits = normalizeDigits(q);
    const like = `%${q}%`;
    const parts = ["ci_normalized LIKE ?", "first_name LIKE ?", "last_name LIKE ?", "phone LIKE ?", "email_normalized LIKE ?"];
    params.push(q.toUpperCase().replace(/[^A-Z0-9]/g, "") + "%", like, like, `%${q}%`, `%${q.toLowerCase()}%`);
    if (digits) {
      parts.push("phone_normalized LIKE ?", "phone_secondary_normalized LIKE ?");
      params.push(`%${digits}%`, `%${digits}%`);
    }
    clauses.push(`(${parts.join(" OR ")})`);
  }
  const rows = await c.env.DB.prepare(
    `SELECT * FROM customers WHERE ${clauses.join(" AND ")} ORDER BY created_at DESC LIMIT 200`,
  )
    .bind(...params)
    .all();
  return c.json({ customers: (rows.results ?? []).map(serializeCustomer) });
});

customerRoutes.post("/", requirePerm("customers.write"), async (c) => {
  const body = await readJsonBody(c.req.raw);
  const ci = requireText(body.ci, "ci", 40);
  const ciNorm = normalizeCi(ci);
  if (!ciNorm) throw new ApiError(400, "ci invalido");
  const first_name = requireText(body.first_name, "first_name", 80);
  const last_name = requireText(body.last_name, "last_name", 80);
  const phoneRaw = requireText(body.phone, "phone", 40);
  const phoneNorm = normalizeDigits(phoneRaw);
  if (phoneNorm.length < 6) throw new ApiError(400, "phone invalido");
  const phone2Raw = optionalText(body.phone_secondary, 40);
  const phone2Norm = phone2Raw ? normalizeDigits(phone2Raw) : null;
  const emailRaw = optionalText(body.email, 160);
  const emailNorm = normalizeEmail(emailRaw);
  const nitRaw = optionalText(body.nit, 40);
  const nitNorm = nitRaw ? nitRaw.toUpperCase().replace(/[^A-Z0-9]/g, "") : null;
  const now = nowIso();

  const dupCi = await c.env.DB.prepare(`SELECT id FROM customers WHERE ci_normalized = ? AND deleted_at IS NULL`).bind(ciNorm).first();
  if (dupCi) throw new ApiError(409, "Ya existe un cliente con ese CI");

  const dupPhone = await c.env.DB.prepare(
    `SELECT id, ci, first_name, last_name FROM customers
     WHERE deleted_at IS NULL AND (phone_normalized = ? OR phone_secondary_normalized = ?) LIMIT 1`,
  )
    .bind(phoneNorm, phoneNorm)
    .first<any>();
  if (dupPhone && body.confirm_shared_phone !== true) {
    return c.json(
      {
        error: "Telefono ya registrado para otro cliente",
        code: "DUPLICATE_PHONE",
        existing: { id: dupPhone.id, ci: dupPhone.ci, name: `${dupPhone.first_name} ${dupPhone.last_name}` },
      },
      409,
    );
  }
  if (dupPhone && body.confirm_shared_phone === true && c.get("user").role_code === "sales_staff") {
    throw new ApiError(403, "Solo administracion puede confirmar telefonos compartidos");
  }

  const id = newId("cus");
  await c.env.DB.prepare(
    `INSERT INTO customers (id, ci, ci_normalized, first_name, last_name, phone, phone_normalized,
       phone_secondary, phone_secondary_normalized, email, email_normalized, nit, nit_normalized,
       status, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  )
    .bind(
      id, ci, ciNorm, first_name, last_name, phoneRaw, phoneNorm,
      phone2Raw, phone2Norm, emailRaw, emailNorm, nitRaw, nitNorm,
      "active", now, now,
    )
    .run();
  await audit(c.env.DB, c.get("user").id, "customer.create", "customers", id, {
    after: { id, ci, first_name, last_name },
  });
  const created = await c.env.DB.prepare(`SELECT * FROM customers WHERE id = ?`).bind(id).first<any>();
  return c.json({ ok: true, customer: serializeCustomer(created) }, 201);
});

customerRoutes.get("/:id", requirePerm("customers.read"), async (c) => {
  const id = c.req.param("id");
  const row = await c.env.DB.prepare(`SELECT * FROM customers WHERE id = ? AND deleted_at IS NULL`).bind(id).first<any>();
  if (!row) throw new ApiError(404, "Cliente no encontrado");
  return c.json({ customer: serializeCustomer(row) });
});

customerRoutes.patch("/:id", requirePerm("customers.write"), async (c) => {
  const id = c.req.param("id");
  const existing = await c.env.DB.prepare(`SELECT * FROM customers WHERE id = ? AND deleted_at IS NULL`).bind(id).first<any>();
  if (!existing) throw new ApiError(404, "Cliente no encontrado");
  const body = await readJsonBody(c.req.raw);
  const now = nowIso();
  const updates: string[] = [];
  const params: any[] = [];
  if (body.ci !== undefined) {
    const ci = requireText(body.ci, "ci", 40);
    const ciNorm = normalizeCi(ci);
    const dup = await c.env.DB.prepare(`SELECT id FROM customers WHERE ci_normalized = ? AND id <> ? AND deleted_at IS NULL`).bind(ciNorm, id).first();
    if (dup) throw new ApiError(409, "CI ya registrado en otro cliente");
    updates.push("ci = ?", "ci_normalized = ?");
    params.push(ci, ciNorm);
  }
  if (body.first_name !== undefined) {
    updates.push("first_name = ?");
    params.push(requireText(body.first_name, "first_name", 80));
  }
  if (body.last_name !== undefined) {
    updates.push("last_name = ?");
    params.push(requireText(body.last_name, "last_name", 80));
  }
  if (body.phone !== undefined) {
    const phoneRaw = requireText(body.phone, "phone", 40);
    const phoneNorm = normalizeDigits(phoneRaw);
    const dup = await c.env.DB.prepare(
      `SELECT id FROM customers WHERE deleted_at IS NULL AND (phone_normalized = ? OR phone_secondary_normalized = ?) AND id <> ?`,
    )
      .bind(phoneNorm, phoneNorm, id)
      .first();
    if (dup && body.confirm_shared_phone !== true) {
      return c.json({ error: "Telefono ya registrado para otro cliente", code: "DUPLICATE_PHONE" }, 409);
    }
    updates.push("phone = ?", "phone_normalized = ?");
    params.push(phoneRaw, phoneNorm);
  }
  if (body.phone_secondary !== undefined) {
    const raw = optionalText(body.phone_secondary, 40);
    updates.push("phone_secondary = ?", "phone_secondary_normalized = ?");
    params.push(raw, raw ? normalizeDigits(raw) : null);
  }
  if (body.email !== undefined) {
    const raw = optionalText(body.email, 160);
    updates.push("email = ?", "email_normalized = ?");
    params.push(raw, normalizeEmail(raw));
  }
  if (body.nit !== undefined) {
    const raw = optionalText(body.nit, 40);
    updates.push("nit = ?", "nit_normalized = ?");
    params.push(raw, raw ? raw.toUpperCase().replace(/[^A-Z0-9]/g, "") : null);
  }
  if (body.status !== undefined) {
    if (!["active", "inactive", "blocked"].includes(body.status)) throw new ApiError(400, "Estado invalido");
    updates.push("status = ?");
    params.push(body.status);
  }
  if (updates.length === 0) return c.json({ ok: true });
  updates.push("updated_at = ?");
  params.push(now, id);
  await c.env.DB.prepare(`UPDATE customers SET ${updates.join(", ")} WHERE id = ?`).bind(...params).run();
  await audit(c.env.DB, c.get("user").id, "customer.update", "customers", id, {
    before: { ci: existing.ci, status: existing.status },
    after: { fields: Object.keys(body) },
  });
  const updated = await c.env.DB.prepare(`SELECT * FROM customers WHERE id = ?`).bind(id).first<any>();
  return c.json({ ok: true, customer: serializeCustomer(updated) });
});

customerRoutes.get("/:id/orders", requirePerm("customers.read"), async (c) => {
  const id = c.req.param("id");
  const customer = await c.env.DB.prepare(`SELECT id FROM customers WHERE id = ? AND deleted_at IS NULL`).bind(id).first();
  if (!customer) throw new ApiError(404, "Cliente no encontrado");
  const rows = await c.env.DB.prepare(
    `SELECT id, order_number, status, total_bob, amount_paid_verified_bob, created_at
     FROM orders WHERE customer_id = ? ORDER BY created_at DESC LIMIT 100`,
  )
    .bind(id)
    .all();
  return c.json({ orders: rows.results ?? [] });
});

customerRoutes.get("/:id/orders/:orderId", requirePerm("customers.read"), requirePerm("sales.read"), async (c) => {
  const customerId = c.req.param("id");
  const customer = await c.env.DB.prepare(`SELECT id FROM customers WHERE id = ? AND deleted_at IS NULL`).bind(customerId).first();
  if (!customer) throw new ApiError(404, "Cliente no encontrado");
  await processExpirations(c.env.DB);
  const detail = await loadOrderDetail(c.env.DB, c.req.param("orderId"), customerId);
  if (!detail) throw new ApiError(404, "Orden no encontrada para este cliente");
  if (!c.get("permissions").has("deliveries.read")) detail.delivery = null;
  return c.json(detail);
});
