// F1.2-RBAC-IMPL-01: aprobacion previa y doble control para cambios sensibles
// manuales de productos y variantes (precio, costo, estado, stock minimo y
// altas de productos/variantes). Implementacion local, sin motor generico.
import { Hono } from "hono";
import type { Context, Next } from "hono";
import { requireAuth, requirePerm } from "./auth";
import { getCategory, isUniqueConstraintError, validateSize } from "./catalog";
import {
  ApiError,
  AppEnv,
  asInt,
  audit,
  newId,
  nowIso,
  optionalText,
  prepareAuditInsert,
  readJsonBody,
  requireText,
  sha256Hex,
} from "./util";

const OPERATION_TYPES = ["product.create", "product.update", "variant.create", "variant.update"] as const;
type OperationType = (typeof OPERATION_TYPES)[number];

const REQUEST_STATUSES = ["pending", "approved", "rejected", "cancelled", "executed"] as const;
type RequestStatus = (typeof REQUEST_STATUSES)[number];

const PRODUCT_SENSITIVE_FIELDS = ["price_bob", "cost_bob", "status"] as const;
const VARIANT_SENSITIVE_FIELDS = ["min_stock", "active"] as const;

// --- Canonicalizacion y hash -------------------------------------------------

function canonicalize(value: unknown): unknown {
  if (Array.isArray(value)) return value.map((item) => canonicalize(item));
  if (value && typeof value === "object") {
    const src = value as Record<string, unknown>;
    const out: Record<string, unknown> = {};
    for (const key of Object.keys(src).sort()) {
      const val = src[key];
      if (val !== undefined) out[key] = canonicalize(val);
    }
    return out;
  }
  return value;
}

function canonicalJson(value: unknown): string {
  return JSON.stringify(canonicalize(value));
}

function parseJsonSafe(value: unknown): any {
  if (value === null || value === undefined || value === "") return null;
  try {
    return JSON.parse(String(value));
  } catch {
    return null;
  }
}

// --- Validacion / construccion de payload aprobado --------------------------

function asObject(raw: unknown, field = "payload"): Record<string, any> {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    throw new ApiError(400, `${field} invalido`);
  }
  return raw as Record<string, any>;
}

function rejectNonZeroStock(raw: Record<string, any>, field: string) {
  if (!Object.prototype.hasOwnProperty.call(raw, field)) return;
  const value = raw[field];
  if (value === undefined || value === null || value === "") return;
  const n = Number(value);
  if (Number.isNaN(n) || n !== 0) {
    throw new ApiError(
      400,
      "El stock inicial no forma parte de la aprobacion comercial; gestione el stock con el circuito de inventario (inventory.write)",
      "STOCK_REQUIRES_INVENTORY",
    );
  }
}

type ApprovalVariant = {
  size_label: string | null;
  color: string | null;
  variant_code: string;
  min_stock: number;
};

function parseVariantCreatePayload(raw: unknown, categoryCode: string): ApprovalVariant {
  const body = asObject(raw, "variante");
  rejectNonZeroStock(body, "stock_qty");
  const sizeLabel = validateSize(body.size_label ?? body.size, categoryCode);
  const color = optionalText(body.color, 60);
  const rawCode = optionalText(body.variant_code ?? body.code, 60);
  const variantCode = (rawCode || [sizeLabel, color].filter(Boolean).join("-") || "UNICA").toUpperCase();
  if (variantCode.length > 60) throw new ApiError(400, "variant_code excede 60 caracteres");
  const minRaw = body.min_stock;
  const min_stock = minRaw === undefined || minRaw === null || minRaw === "" ? 0 : asInt(minRaw, "min_stock", { min: 0 });
  return { size_label: sizeLabel, color, variant_code: variantCode, min_stock };
}

type BuiltRequest = {
  operationType: OperationType;
  targetType: "products" | "product_variants";
  targetId: string | null;
  payload: Record<string, unknown>;
  beforeSnapshot: Record<string, unknown> | null;
};

async function buildRequest(
  db: D1Database,
  operationType: OperationType,
  targetIdRaw: unknown,
  rawPayload: unknown,
): Promise<BuiltRequest> {
  if (operationType === "product.create") {
    const raw = asObject(rawPayload);
    if (Object.prototype.hasOwnProperty.call(raw, "stock_qty")) rejectNonZeroStock(raw, "stock_qty");
    const category = await getCategory(db, raw.category_id ?? raw.category_code ?? raw.category);
    const name = requireText(raw.name, "name", 160);
    const sku = optionalText(raw.sku, 60);
    const description = optionalText(raw.description, 1000);
    const price_bob = asInt(raw.price_bob, "price_bob", { min: 0 });
    const cost_bob =
      raw.cost_bob === undefined || raw.cost_bob === null || raw.cost_bob === ""
        ? null
        : asInt(raw.cost_bob, "cost_bob", { min: 0 });
    if (raw.variants !== undefined && !Array.isArray(raw.variants)) {
      throw new ApiError(400, "variants debe ser una lista");
    }
    const variants = (Array.isArray(raw.variants) ? raw.variants : []).map((v: unknown) =>
      parseVariantCreatePayload(v, category.code),
    );
    const seen = new Set<string>();
    for (const v of variants) {
      if (seen.has(v.variant_code)) {
        throw new ApiError(409, `Variante duplicada en la solicitud: ${v.variant_code}`);
      }
      seen.add(v.variant_code);
    }
    if (sku) {
      const dup = await db.prepare(`SELECT id FROM products WHERE sku = ? LIMIT 1`).bind(sku).first<any>();
      if (dup) throw new ApiError(409, "Ya existe un producto con ese SKU");
    }
    return {
      operationType,
      targetType: "products",
      targetId: null,
      payload: { category_id: category.id, category_code: category.code, name, sku, description, price_bob, cost_bob, variants },
      beforeSnapshot: null,
    };
  }

  if (operationType === "variant.create") {
    const productId = requireText(targetIdRaw, "target_id", 80);
    const product = await db
      .prepare(`SELECT p.*, c.code AS category_code FROM products p JOIN categories c ON c.id = p.category_id WHERE p.id = ?`)
      .bind(productId)
      .first<any>();
    if (!product) throw new ApiError(404, "Producto no encontrado");
    const parsed = parseVariantCreatePayload(asObject(rawPayload), product.category_code);
    const dup = await db
      .prepare(`SELECT id FROM product_variants WHERE product_id = ? AND variant_code = ? LIMIT 1`)
      .bind(productId, parsed.variant_code)
      .first<any>();
    if (dup) throw new ApiError(409, "Ya existe una variante con ese codigo para el producto");
    return {
      operationType,
      targetType: "products",
      targetId: productId,
      payload: { product_id: productId, ...parsed },
      beforeSnapshot: productSnapshot(product),
    };
  }

  if (operationType === "product.update") {
    const targetId = requireText(targetIdRaw, "target_id", 80);
    const existing = await db.prepare(`SELECT * FROM products WHERE id = ?`).bind(targetId).first<any>();
    if (!existing) throw new ApiError(404, "Producto no encontrado");
    const raw = asObject(rawPayload);
    for (const key of Object.keys(raw)) {
      if (!(PRODUCT_SENSITIVE_FIELDS as readonly string[]).includes(key)) {
        throw new ApiError(400, `Campo no permitido en solicitud de cambio de producto: ${key}`);
      }
    }
    const payload: Record<string, unknown> = {};
    if (raw.price_bob !== undefined) payload.price_bob = asInt(raw.price_bob, "price_bob", { min: 0 });
    if (raw.cost_bob !== undefined) {
      payload.cost_bob = raw.cost_bob === null || raw.cost_bob === "" ? null : asInt(raw.cost_bob, "cost_bob", { min: 0 });
    }
    if (raw.status !== undefined) {
      if (!["active", "archived"].includes(raw.status)) throw new ApiError(400, "Estado invalido");
      payload.status = raw.status;
    }
    if (Object.keys(payload).length === 0) {
      throw new ApiError(400, "La solicitud debe incluir al menos un campo sensible (price_bob, cost_bob, status)");
    }
    return { operationType, targetType: "products", targetId, payload, beforeSnapshot: productSnapshot(existing) };
  }

  // variant.update
  const targetId = requireText(targetIdRaw, "target_id", 80);
  const existing = await db.prepare(`SELECT * FROM product_variants WHERE id = ?`).bind(targetId).first<any>();
  if (!existing) throw new ApiError(404, "Variante no encontrada");
  const raw = asObject(rawPayload);
  for (const key of Object.keys(raw)) {
    if (!(VARIANT_SENSITIVE_FIELDS as readonly string[]).includes(key)) {
      throw new ApiError(400, `Campo no permitido en solicitud de cambio de variante: ${key}`);
    }
  }
  const payload: Record<string, unknown> = {};
  if (raw.min_stock !== undefined) payload.min_stock = asInt(raw.min_stock, "min_stock", { min: 0 });
  if (raw.active !== undefined) {
    const active =
      raw.active === true || raw.active === 1 || raw.active === "1"
        ? 1
        : raw.active === false || raw.active === 0 || raw.active === "0"
          ? 0
          : null;
    if (active === null) throw new ApiError(400, "active invalido");
    payload.active = active;
  }
  if (Object.keys(payload).length === 0) {
    throw new ApiError(400, "La solicitud debe incluir al menos un campo sensible (min_stock, active)");
  }
  return { operationType, targetType: "product_variants", targetId, payload, beforeSnapshot: variantSnapshot(existing) };
}

// --- Snapshots / vistas de auditoria ----------------------------------------

function productSnapshot(row: any) {
  return {
    id: row.id,
    category_id: row.category_id,
    sku: row.sku ?? null,
    name: row.name,
    description: row.description ?? null,
    price_bob: row.price_bob,
    cost_bob: row.cost_bob ?? null,
    status: row.status,
    updated_at: row.updated_at,
  };
}

function variantSnapshot(row: any) {
  return {
    id: row.id,
    product_id: row.product_id,
    size_label: row.size_label ?? null,
    color: row.color ?? null,
    variant_code: row.variant_code,
    stock_qty: row.stock_qty,
    min_stock: row.min_stock,
    active: row.active,
    updated_at: row.updated_at,
  };
}

function productAuditView(row: any) {
  if (!row) return null;
  return {
    category_id: row.category_id ?? null,
    sku: row.sku ?? null,
    name: row.name ?? null,
    description: row.description ?? null,
    price_bob: row.price_bob ?? null,
    cost_bob: row.cost_bob ?? null,
    status: row.status ?? null,
  };
}

function variantAuditView(row: any) {
  if (!row) return null;
  return {
    product_id: row.product_id ?? null,
    size_label: row.size_label ?? null,
    color: row.color ?? null,
    variant_code: row.variant_code ?? null,
    stock_qty: row.stock_qty ?? null,
    min_stock: row.min_stock ?? null,
    active: row.active ?? null,
  };
}

// --- Vistas de solicitudes ---------------------------------------------------

const REQUEST_VIEW_SQL = `
SELECT r.*,
  ru.first_name || ' ' || ru.last_name AS requested_by_name,
  d.id AS decision_id, d.decision AS decision_value, d.actor_user_id AS decision_actor_user_id,
  d.decided_at AS decision_decided_at, d.reason AS decision_reason,
  du.first_name || ' ' || du.last_name AS decision_actor_name,
  e.id AS execution_id, e.approver_user_id AS execution_approver_user_id,
  e.executed_by_user_id AS execution_executed_by_user_id, e.executed_at AS execution_executed_at,
  e.result AS execution_result, e.result_entity_type AS execution_result_entity_type,
  e.result_entity_id AS execution_result_entity_id,
  eu.first_name || ' ' || eu.last_name AS execution_executed_by_name
FROM approval_requests r
LEFT JOIN users ru ON ru.id = r.requested_by_user_id
LEFT JOIN approval_decisions d ON d.request_id = r.id
LEFT JOIN users du ON du.id = d.actor_user_id
LEFT JOIN approval_executions e ON e.request_id = r.id
LEFT JOIN users eu ON eu.id = e.executed_by_user_id
`;

function toView(row: any) {
  return {
    id: row.id,
    operation_type: row.operation_type,
    target_type: row.target_type,
    target_id: row.target_id ?? null,
    status: row.status,
    reason: row.reason,
    payload: parseJsonSafe(row.payload_json),
    payload_hash: row.payload_hash,
    before: parseJsonSafe(row.before_json),
    before_hash: row.before_hash ?? null,
    requested_by_user_id: row.requested_by_user_id,
    requested_by_name: row.requested_by_name ?? null,
    requested_at: row.requested_at,
    updated_at: row.updated_at,
    cancelled_by_user_id: row.cancelled_by_user_id ?? null,
    cancelled_at: row.cancelled_at ?? null,
    cancel_reason: row.cancel_reason ?? null,
    decision: row.decision_id
      ? {
          id: row.decision_id,
          decision: row.decision_value,
          actor_user_id: row.decision_actor_user_id,
          actor_name: row.decision_actor_name ?? null,
          decided_at: row.decision_decided_at,
          reason: row.decision_reason,
        }
      : null,
    execution: row.execution_id
      ? {
          id: row.execution_id,
          approver_user_id: row.execution_approver_user_id,
          executed_by_user_id: row.execution_executed_by_user_id,
          executed_by_name: row.execution_executed_by_name ?? null,
          executed_at: row.execution_executed_at,
          result: row.execution_result,
          result_entity_type: row.execution_result_entity_type,
          result_entity_id: row.execution_result_entity_id,
        }
      : null,
  };
}

async function loadRequestView(db: D1Database, id: string) {
  const row = await db.prepare(`${REQUEST_VIEW_SQL} WHERE r.id = ? LIMIT 1`).bind(id).first<any>();
  return row ? toView(row) : null;
}

// --- Guardia transaccional y errores ----------------------------------------

// Inserta/actualiza la fila unica de approval_guard con ok = 0 si la condicion
// no se cumple; el CHECK (ok = 1) aborta el batch y D1 revierte todo.
function guardStatement(db: D1Database, conditionSql: string, params: any[]): D1PreparedStatement {
  return db
    .prepare(
      `INSERT INTO approval_guard (id, ok)
       VALUES (1, CASE WHEN (${conditionSql}) THEN 1 ELSE 0 END)
       ON CONFLICT(id) DO UPDATE SET ok = excluded.ok`,
    )
    .bind(...params);
}

function isApprovalBatchConflict(err: unknown): boolean {
  const msg = String((err as { message?: unknown } | null)?.message ?? err ?? "");
  return /CHECK constraint failed|UNIQUE constraint failed|approval_requests|approval_decisions|approval_executions|approval_guard|immutable|invalid status transition|append-only/i.test(
    msg,
  );
}

// --- Rutas -------------------------------------------------------------------

export const approvalRoutes = new Hono<AppEnv>();
approvalRoutes.use("*", requireAuth);

// Solo owner activo (requireAuth exige usuario activo) con MFA verificada en la
// sesion puede aprobar o rechazar. superadmin/admin_general no tienen autoridad
// comercial (D-18).
async function requireOwnerApprover(c: Context<AppEnv>, next: Next) {
  const user = c.get("user");
  const ok = Boolean(
    user && user.role_code === "owner" && user.mfa_enabled === true && c.get("session_mfa_verified") === true,
  );
  if (!ok) {
    await audit(c.env.DB, user?.id ?? null, "approval.denied", "approval_requests", c.req.param("id") ?? "desconocida", {
      metadata: {
        action: new URL(c.req.url).pathname,
        method: c.req.method,
        role_code: user?.role_code ?? null,
      },
    });
    throw new ApiError(
      403,
      "Solo el propietario activo con MFA verificada puede aprobar o rechazar cambios sensibles",
      "OWNER_APPROVAL_REQUIRED",
    );
  }
  await next();
}

approvalRoutes.post("/requests", requirePerm("products.write"), async (c) => {
  const db = c.env.DB;
  const body = await readJsonBody(c.req.raw);
  const operationType = String(body.operation_type ?? "").trim() as OperationType;
  if (!(OPERATION_TYPES as readonly string[]).includes(operationType)) {
    throw new ApiError(400, "operation_type invalido (product.create|product.update|variant.create|variant.update)");
  }
  const reason = requireText(body.reason, "reason", 500);
  const built = await buildRequest(db, operationType, body.target_id, body.payload);
  const beforeJson = built.beforeSnapshot ? canonicalJson(built.beforeSnapshot) : null;
  const beforeHash = built.beforeSnapshot ? await sha256Hex(canonicalJson(built.beforeSnapshot)) : null;
  const payloadHash = await sha256Hex(
    canonicalJson({
      operation_type: built.operationType,
      target_type: built.targetType,
      target_id: built.targetId,
      payload: built.payload,
      before_hash: beforeHash,
    }),
  );
  const id = newId("apr");
  const now = nowIso();
  const actorId = c.get("user").id;
  const auditId = newId("aud");
  const statements = [
    db
      .prepare(
        `INSERT INTO approval_requests
           (id, operation_type, target_type, target_id, payload_json, payload_hash, before_json, before_hash,
            status, requested_by_user_id, requested_at, reason, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?, ?, ?)`,
      )
      .bind(
        id,
        built.operationType,
        built.targetType,
        built.targetId,
        canonicalJson(built.payload),
        payloadHash,
        beforeJson,
        beforeHash,
        actorId,
        now,
        reason,
        now,
      ),
    prepareAuditInsert(db, actorId, "approval.request", "approval_requests", id, {
      id: auditId,
      requestId: id,
      before: built.beforeSnapshot,
      after: built.payload,
      metadata: {
        operation_type: built.operationType,
        target_type: built.targetType,
        target_id: built.targetId,
        reason,
      },
    }),
    guardStatement(
      db,
      `EXISTS (SELECT 1 FROM approval_requests WHERE id = ? AND status = 'pending' AND payload_hash = ? AND requested_by_user_id = ? AND requested_at = ?)
       AND EXISTS (SELECT 1 FROM audit_logs WHERE id = ? AND request_id = ? AND action = 'approval.request')`,
      [id, payloadHash, actorId, now, auditId, id],
    ),
  ];
  try {
    await db.batch(statements);
  } catch (err) {
    if (isApprovalBatchConflict(err)) {
      throw new ApiError(409, "No se pudo registrar la solicitud de forma consistente", "APPROVAL_CONFLICT");
    }
    throw err;
  }
  return c.json({ ok: true, request: await loadRequestView(db, id) }, 201);
});

approvalRoutes.get("/requests", requirePerm("products.read"), async (c) => {
  const clauses = ["1 = 1"];
  const params: any[] = [];
  const status = String(c.req.query("status") ?? "").trim();
  if (status) {
    if (!(REQUEST_STATUSES as readonly string[]).includes(status)) throw new ApiError(400, "status invalido");
    clauses.push("r.status = ?");
    params.push(status);
  }
  const operationType = String(c.req.query("operation_type") ?? "").trim();
  if (operationType) {
    if (!(OPERATION_TYPES as readonly string[]).includes(operationType)) throw new ApiError(400, "operation_type invalido");
    clauses.push("r.operation_type = ?");
    params.push(operationType);
  }
  const targetId = String(c.req.query("target_id") ?? "").trim();
  if (targetId) {
    clauses.push("r.target_id = ?");
    params.push(targetId);
  }
  const mine = String(c.req.query("mine") ?? "").trim();
  if (mine === "1" || mine === "true") {
    clauses.push("r.requested_by_user_id = ?");
    params.push(c.get("user").id);
  }
  const limit = Math.max(1, Math.min(Number(c.req.query("limit") ?? 200) || 200, 500));
  params.push(limit);
  const rows = await c.env.DB.prepare(
    `${REQUEST_VIEW_SQL} WHERE ${clauses.join(" AND ")} ORDER BY r.requested_at DESC LIMIT ?`,
  )
    .bind(...params)
    .all<any>();
  return c.json({ requests: (rows.results ?? []).map(toView) });
});

approvalRoutes.get("/requests/:id", requirePerm("products.read"), async (c) => {
  const view = await loadRequestView(c.env.DB, c.req.param("id") ?? "");
  if (!view) throw new ApiError(404, "Solicitud no encontrada");
  return c.json({ request: view });
});

async function handleDecision(c: Context<AppEnv>, decision: "approved" | "rejected") {
  const db = c.env.DB;
  const actor = c.get("user");
  const id = c.req.param("id") ?? "";
  const body = await readJsonBody(c.req.raw);
  const reason = requireText(body.reason, "reason", 500);
  const reqRow = await db.prepare(`SELECT * FROM approval_requests WHERE id = ?`).bind(id).first<any>();
  if (!reqRow) throw new ApiError(404, "Solicitud no encontrada");
  if (reqRow.status !== "pending") {
    throw new ApiError(409, `La solicitud no esta pendiente (estado: ${reqRow.status})`, "INVALID_APPROVAL_STATE");
  }
  const now = nowIso();
  const decId = newId("apd");
  const auditId = newId("aud");
  const action = decision === "approved" ? "approval.approve" : "approval.reject";
  const statements = [
    db
      .prepare(`UPDATE approval_requests SET status = ?, updated_at = ? WHERE id = ? AND status = 'pending'`)
      .bind(decision, now, id),
    db
      .prepare(
        `INSERT INTO approval_decisions (id, request_id, decision, actor_user_id, decided_at, reason)
         VALUES (?, ?, ?, ?, ?, ?)`,
      )
      .bind(decId, id, decision, actor.id, now, reason),
    prepareAuditInsert(db, actor.id, action, "approval_requests", id, {
      id: auditId,
      requestId: id,
      after: { decision, reason, decided_at: now, actor_user_id: actor.id, actor_role: actor.role_code },
      metadata: {
        operation_type: reqRow.operation_type,
        target_type: reqRow.target_type,
        target_id: reqRow.target_id ?? null,
        reason,
      },
    }),
    guardStatement(
      db,
      `EXISTS (SELECT 1 FROM approval_requests WHERE id = ? AND status = ? AND updated_at = ?)
       AND EXISTS (SELECT 1 FROM approval_decisions WHERE id = ? AND request_id = ? AND decision = ? AND actor_user_id = ? AND decided_at = ? AND reason = ?)
       AND EXISTS (SELECT 1 FROM audit_logs WHERE id = ? AND request_id = ? AND action = ?)`,
      [id, decision, now, decId, id, decision, actor.id, now, reason, auditId, id, action],
    ),
  ];
  try {
    await db.batch(statements);
  } catch (err) {
    if (isApprovalBatchConflict(err)) {
      throw new ApiError(
        409,
        "La solicitud cambio de estado o no pudo registrarse la auditoria; la operacion fue revertida",
        "APPROVAL_CONFLICT",
      );
    }
    throw err;
  }
  return c.json({ ok: true, request: await loadRequestView(db, id) });
}

approvalRoutes.post("/requests/:id/approve", requireOwnerApprover, async (c) => handleDecision(c, "approved"));
approvalRoutes.post("/requests/:id/reject", requireOwnerApprover, async (c) => handleDecision(c, "rejected"));

approvalRoutes.post("/requests/:id/cancel", requirePerm("products.read"), async (c) => {
  const db = c.env.DB;
  const actor = c.get("user");
  const id = c.req.param("id") ?? "";
  const reqRow = await db.prepare(`SELECT * FROM approval_requests WHERE id = ?`).bind(id).first<any>();
  if (!reqRow) throw new ApiError(404, "Solicitud no encontrada");
  if (reqRow.requested_by_user_id !== actor.id && actor.role_code !== "owner") {
    await audit(db, actor.id, "approval.denied", "approval_requests", id, {
      metadata: { action: "cancel", role_code: actor.role_code },
    });
    throw new ApiError(403, "Solo el solicitante o el propietario pueden cancelar la solicitud");
  }
  if (!["pending", "approved"].includes(reqRow.status)) {
    throw new ApiError(409, `La solicitud no puede cancelarse (estado: ${reqRow.status})`, "INVALID_APPROVAL_STATE");
  }
  const body = await readJsonBody(c.req.raw);
  const reason = requireText(body.reason, "reason", 500);
  const now = nowIso();
  const auditId = newId("aud");
  const statements = [
    db
      .prepare(
        `UPDATE approval_requests
         SET status = 'cancelled', cancelled_by_user_id = ?, cancelled_at = ?, cancel_reason = ?, updated_at = ?
         WHERE id = ? AND status IN ('pending', 'approved')`,
      )
      .bind(actor.id, now, reason, now, id),
    prepareAuditInsert(db, actor.id, "approval.cancel", "approval_requests", id, {
      id: auditId,
      requestId: id,
      after: {
        previous_status: reqRow.status,
        status: "cancelled",
        cancelled_by_user_id: actor.id,
        cancelled_at: now,
        reason,
      },
      metadata: {
        operation_type: reqRow.operation_type,
        target_type: reqRow.target_type,
        target_id: reqRow.target_id ?? null,
        reason,
      },
    }),
    guardStatement(
      db,
      `EXISTS (SELECT 1 FROM approval_requests WHERE id = ? AND status = 'cancelled' AND cancelled_by_user_id = ? AND cancelled_at = ? AND cancel_reason = ? AND updated_at = ?)
       AND EXISTS (SELECT 1 FROM audit_logs WHERE id = ? AND request_id = ? AND action = 'approval.cancel')`,
      [id, actor.id, now, reason, now, auditId, id],
    ),
  ];
  try {
    await db.batch(statements);
  } catch (err) {
    if (isApprovalBatchConflict(err)) {
      throw new ApiError(
        409,
        "La solicitud cambio de estado o no pudo registrarse la auditoria; la operacion fue revertida",
        "APPROVAL_CONFLICT",
      );
    }
    throw err;
  }
  return c.json({ ok: true, request: await loadRequestView(db, id) });
});

approvalRoutes.post("/requests/:id/execute", requirePerm("products.write"), async (c) => {
  const db = c.env.DB;
  const actor = c.get("user");
  const id = c.req.param("id") ?? "";
  // No se acepta payload nuevo del cliente durante la ejecucion.
  const row = await db.prepare(`SELECT * FROM approval_requests WHERE id = ?`).bind(id).first<any>();
  if (!row) throw new ApiError(404, "Solicitud no encontrada");
  if (row.status === "executed") throw new ApiError(409, "La solicitud ya fue ejecutada", "APPROVAL_ALREADY_EXECUTED");
  if (row.status !== "approved") {
    throw new ApiError(409, `La solicitud no esta aprobada (estado: ${row.status})`, "APPROVAL_NOT_APPROVED");
  }
  const decision = await db
    .prepare(`SELECT * FROM approval_decisions WHERE request_id = ? AND decision = 'approved' LIMIT 1`)
    .bind(id)
    .first<any>();
  if (!decision) {
    throw new ApiError(409, "La solicitud no tiene una aprobacion valida registrada", "APPROVAL_NOT_APPROVED");
  }
  if (decision.actor_user_id === actor.id) {
    throw new ApiError(403, "El aprobador no puede ejecutar la misma solicitud (doble control)", "SELF_EXECUTION_FORBIDDEN");
  }

  // Verificar integridad del payload y del estado previo persistidos.
  const payload = parseJsonSafe(row.payload_json);
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    throw new ApiError(409, "El payload aprobado es invalido", "APPROVAL_TAMPERED");
  }
  const recomputedHash = await sha256Hex(
    canonicalJson({
      operation_type: row.operation_type,
      target_type: row.target_type,
      target_id: row.target_id ?? null,
      payload,
      before_hash: row.before_hash ?? null,
    }),
  );
  if (recomputedHash !== row.payload_hash) {
    throw new ApiError(409, "El payload persistido no coincide con el hash aprobado", "APPROVAL_TAMPERED");
  }
  let beforeSnapshot: any = null;
  if (row.before_json) {
    beforeSnapshot = parseJsonSafe(row.before_json);
    if (!beforeSnapshot || !row.before_hash) {
      throw new ApiError(409, "El estado previo persistido es invalido", "APPROVAL_TAMPERED");
    }
    const beforeCheck = await sha256Hex(canonicalJson(beforeSnapshot));
    if (beforeCheck !== row.before_hash) {
      throw new ApiError(409, "El estado previo persistido no coincide con su hash", "APPROVAL_TAMPERED");
    }
  }

  // Releer el objeto actual y comparar con el estado aprobado.
  let currentRow: any = null;
  let currentSnapshot: any = null;
  if (row.operation_type === "product.update") {
    currentRow = await db.prepare(`SELECT * FROM products WHERE id = ?`).bind(row.target_id).first<any>();
    if (!currentRow) throw new ApiError(409, "El objeto objetivo ya no existe", "APPROVAL_OBJECT_CHANGED");
    currentSnapshot = productSnapshot(currentRow);
  } else if (row.operation_type === "variant.update") {
    currentRow = await db.prepare(`SELECT * FROM product_variants WHERE id = ?`).bind(row.target_id).first<any>();
    if (!currentRow) throw new ApiError(409, "El objeto objetivo ya no existe", "APPROVAL_OBJECT_CHANGED");
    currentSnapshot = variantSnapshot(currentRow);
  } else if (row.operation_type === "variant.create") {
    currentRow = await db
      .prepare(`SELECT p.*, c.code AS category_code FROM products p JOIN categories c ON c.id = p.category_id WHERE p.id = ?`)
      .bind(row.target_id)
      .first<any>();
    if (!currentRow) throw new ApiError(409, "El producto objetivo ya no existe", "APPROVAL_OBJECT_CHANGED");
    currentSnapshot = productSnapshot(currentRow);
  }
  if (beforeSnapshot) {
    const currentHash = currentSnapshot ? await sha256Hex(canonicalJson(currentSnapshot)) : null;
    if (!row.before_hash || currentHash !== row.before_hash) {
      throw new ApiError(
        409,
        "El objeto cambio despues de la aprobacion; la solicitud no puede ejecutarse",
        "APPROVAL_OBJECT_CHANGED",
      );
    }
  } else if (row.operation_type !== "product.create") {
    throw new ApiError(409, "Solicitud sin estado previo verificable", "APPROVAL_TAMPERED");
  }

  const now = nowIso();
  const execId = newId("aex");
  const auditExecId = newId("aud");
  const auditCatId = newId("aud");
  const approverId = decision.actor_user_id;
  const executorId = actor.id;

  let resultEntityType: "products" | "product_variants" = "products";
  let resultEntityId = "";
  const mutationStatements: D1PreparedStatement[] = [];
  const guardParts: string[] = [];
  const guardParams: any[] = [];
  const addGuard = (sql: string, ...params: any[]) => {
    guardParts.push(sql);
    guardParams.push(...params);
  };
  let catalogAudit: { action: string; entityType: string; entityId: string; before: unknown; after: unknown } | null = null;

  if (row.operation_type === "product.create") {
    const category = await db.prepare(`SELECT id, code FROM categories WHERE id = ?`).bind(payload.category_id).first<any>();
    if (!category) throw new ApiError(409, "La categoria aprobada ya no existe", "APPROVAL_OBJECT_CHANGED");
    if (payload.sku) {
      const dupSku = await db.prepare(`SELECT id FROM products WHERE sku = ? LIMIT 1`).bind(payload.sku).first<any>();
      if (dupSku) throw new ApiError(409, "Ya existe un producto con ese SKU", "APPROVAL_CONFLICT");
    }
    const variants: any[] = Array.isArray(payload.variants) ? payload.variants : [];
    const productId = newId("prd");
    resultEntityType = "products";
    resultEntityId = productId;
    mutationStatements.push(
      db
        .prepare(
          `INSERT INTO products (id, category_id, sku, name, description, price_bob, cost_bob, status, created_at, updated_at)
           SELECT ?, ?, ?, ?, ?, ?, ?, 'active', ?, ?
           WHERE EXISTS (SELECT 1 FROM approval_executions WHERE id = ?)`,
        )
        .bind(
          productId,
          payload.category_id,
          payload.sku ?? null,
          payload.name,
          payload.description ?? null,
          payload.price_bob,
          payload.cost_bob ?? null,
          now,
          now,
          execId,
        ),
    );
    addGuard(
      `EXISTS (SELECT 1 FROM products WHERE id = ? AND created_at = ? AND category_id = ? AND name = ? AND price_bob = ? AND status = 'active' AND (cost_bob IS ?))`,
      productId,
      now,
      payload.category_id,
      payload.name,
      payload.price_bob,
      payload.cost_bob ?? null,
    );
    const variantIds: string[] = [];
    for (const v of variants) {
      const variantId = newId("var");
      variantIds.push(variantId);
      mutationStatements.push(
        db
          .prepare(
            `INSERT INTO product_variants (id, product_id, size_label, color, variant_code, stock_qty, min_stock, active, created_at, updated_at)
             SELECT ?, ?, ?, ?, ?, 0, ?, 1, ?, ?
             WHERE EXISTS (SELECT 1 FROM approval_executions WHERE id = ?)`,
          )
          .bind(
            variantId,
            productId,
            v.size_label ?? null,
            v.color ?? null,
            v.variant_code,
            v.min_stock ?? 0,
            now,
            now,
            execId,
          ),
      );
      addGuard(
        `EXISTS (SELECT 1 FROM product_variants WHERE id = ? AND product_id = ? AND variant_code = ? AND min_stock = ? AND active = 1 AND stock_qty = 0 AND created_at = ?)`,
        variantId,
        productId,
        v.variant_code,
        v.min_stock ?? 0,
        now,
      );
    }
    addGuard(
      `(SELECT count(*) FROM product_variants WHERE product_id = ? AND created_at = ?) = ?`,
      productId,
      now,
      variants.length,
    );
    catalogAudit = {
      action: "product.create",
      entityType: "products",
      entityId: productId,
      before: null,
      after: {
        ...productAuditView({ ...payload, status: "active" }),
        category_code: category.code,
        variants_count: variants.length,
        variant_codes: variants.map((v) => v.variant_code),
        variant_ids: variantIds,
      },
    };
  } else if (row.operation_type === "product.update") {
    const fields = PRODUCT_SENSITIVE_FIELDS.filter((f) => (payload as any)[f] !== undefined);
    if (fields.length === 0) throw new ApiError(409, "Payload aprobado sin cambios", "APPROVAL_TAMPERED");
    const sets: string[] = [];
    const setParams: any[] = [];
    for (const f of fields) {
      sets.push(`${f} = ?`);
      setParams.push(payload[f]);
    }
    sets.push("updated_at = ?");
    setParams.push(now, row.target_id, beforeSnapshot.updated_at, execId);
    mutationStatements.push(
      db
        .prepare(
          `UPDATE products SET ${sets.join(", ")}
           WHERE id = ? AND updated_at = ? AND EXISTS (SELECT 1 FROM approval_executions WHERE id = ?)`,
        )
        .bind(...setParams),
    );
    resultEntityType = "products";
    resultEntityId = row.target_id;
    const afterView: any = { ...productAuditView(currentRow) };
    for (const f of fields) afterView[f] = (payload as any)[f];
    catalogAudit = {
      action: "product.update",
      entityType: "products",
      entityId: row.target_id,
      before: productAuditView(currentRow),
      after: { ...afterView, changed_fields: fields },
    };
    addGuard(`EXISTS (SELECT 1 FROM products WHERE id = ? AND updated_at = ?)`, row.target_id, now);
    for (const f of fields) {
      addGuard(`EXISTS (SELECT 1 FROM products WHERE id = ? AND ${f} IS ?)`, row.target_id, (payload as any)[f]);
    }
  } else if (row.operation_type === "variant.create") {
    const productId = payload.product_id;
    const dup = await db
      .prepare(`SELECT id FROM product_variants WHERE product_id = ? AND variant_code = ? LIMIT 1`)
      .bind(productId, payload.variant_code)
      .first<any>();
    if (dup) throw new ApiError(409, "Ya existe una variante con ese codigo para el producto", "APPROVAL_CONFLICT");
    const variantId = newId("var");
    resultEntityType = "product_variants";
    resultEntityId = variantId;
    mutationStatements.push(
      db
        .prepare(
          `INSERT INTO product_variants (id, product_id, size_label, color, variant_code, stock_qty, min_stock, active, created_at, updated_at)
           SELECT ?, ?, ?, ?, ?, 0, ?, 1, ?, ?
           WHERE EXISTS (SELECT 1 FROM approval_executions WHERE id = ?)`,
        )
        .bind(
          variantId,
          productId,
          payload.size_label ?? null,
          payload.color ?? null,
          payload.variant_code,
          payload.min_stock ?? 0,
          now,
          now,
          execId,
        ),
    );
    addGuard(
      `EXISTS (SELECT 1 FROM product_variants WHERE id = ? AND product_id = ? AND variant_code = ? AND min_stock = ? AND active = 1 AND stock_qty = 0 AND created_at = ?)`,
      variantId,
      productId,
      payload.variant_code,
      payload.min_stock ?? 0,
      now,
    );
    catalogAudit = {
      action: "variant.create",
      entityType: "product_variants",
      entityId: variantId,
      before: null,
      after: variantAuditView({
        ...payload,
        id: variantId,
        stock_qty: 0,
        active: 1,
        updated_at: now,
      }),
    };
  } else if (row.operation_type === "variant.update") {
    const sets: string[] = [];
    const setParams: any[] = [];
    if (payload.min_stock !== undefined) {
      sets.push("min_stock = ?");
      setParams.push(payload.min_stock);
    }
    if (payload.active !== undefined) {
      sets.push("active = ?");
      setParams.push(payload.active);
    }
    if (sets.length === 0) throw new ApiError(409, "Payload aprobado sin cambios", "APPROVAL_TAMPERED");
    sets.push("updated_at = ?");
    setParams.push(now, row.target_id, beforeSnapshot.updated_at, execId);
    mutationStatements.push(
      db
        .prepare(
          `UPDATE product_variants SET ${sets.join(", ")}
           WHERE id = ? AND updated_at = ? AND EXISTS (SELECT 1 FROM approval_executions WHERE id = ?)`,
        )
        .bind(...setParams),
    );
    resultEntityType = "product_variants";
    resultEntityId = row.target_id;
    const afterView: any = { ...variantAuditView(currentRow) };
    const changed: string[] = [];
    if (payload.min_stock !== undefined) {
      afterView.min_stock = payload.min_stock;
      changed.push("min_stock");
    }
    if (payload.active !== undefined) {
      afterView.active = payload.active;
      changed.push("active");
    }
    catalogAudit = {
      action: "variant.update",
      entityType: "product_variants",
      entityId: row.target_id,
      before: variantAuditView(currentRow),
      after: { ...afterView, changed_fields: changed },
    };
    addGuard(`EXISTS (SELECT 1 FROM product_variants WHERE id = ? AND updated_at = ?)`, row.target_id, now);
    if (payload.min_stock !== undefined) {
      addGuard(`EXISTS (SELECT 1 FROM product_variants WHERE id = ? AND min_stock = ?)`, row.target_id, payload.min_stock);
    }
    if (payload.active !== undefined) {
      addGuard(`EXISTS (SELECT 1 FROM product_variants WHERE id = ? AND active = ?)`, row.target_id, payload.active);
    }
  } else {
    throw new ApiError(400, "operation_type invalido");
  }

  if (!catalogAudit) throw new ApiError(500, "Operacion de aprobacion no soportada");

  addGuard(`EXISTS (SELECT 1 FROM approval_requests WHERE id = ? AND status = 'executed' AND updated_at = ?)`, id, now);
  addGuard(
    `EXISTS (SELECT 1 FROM approval_executions WHERE id = ? AND request_id = ? AND approver_user_id = ? AND executed_by_user_id = ? AND executed_at = ? AND result_entity_type = ? AND result_entity_id = ?)`,
    execId,
    id,
    approverId,
    executorId,
    now,
    resultEntityType,
    resultEntityId,
  );
  addGuard(
    `EXISTS (SELECT 1 FROM audit_logs WHERE id = ? AND request_id = ? AND action = 'approval.execute')`,
    auditExecId,
    id,
  );
  addGuard(
    `EXISTS (SELECT 1 FROM audit_logs WHERE id = ? AND request_id = ? AND action = ?)`,
    auditCatId,
    id,
    catalogAudit.action,
  );

  const execGuard = { whereExistsSql: "SELECT 1 FROM approval_executions WHERE id = ?", params: [execId] };
  const statements: D1PreparedStatement[] = [
    db.prepare(`UPDATE approval_requests SET status = 'executed', updated_at = ? WHERE id = ? AND status = 'approved'`).bind(now, id),
    db
      .prepare(
        `INSERT INTO approval_executions
           (id, request_id, approver_user_id, executed_by_user_id, executed_at, result, result_entity_type, result_entity_id)
         SELECT ?, ?, ?, ?, ?, 'success', ?, ?
         WHERE EXISTS (SELECT 1 FROM approval_requests WHERE id = ? AND status = 'executed' AND updated_at = ?)`,
      )
      .bind(execId, id, approverId, executorId, now, resultEntityType, resultEntityId, id, now),
    ...mutationStatements,
    prepareAuditInsert(db, executorId, "approval.execute", "approval_requests", id, {
      id: auditExecId,
      requestId: id,
      guard: execGuard,
      after: {
        result_entity_type: resultEntityType,
        result_entity_id: resultEntityId,
        approver_user_id: approverId,
        executed_by_user_id: executorId,
        executed_at: now,
        operation_type: row.operation_type,
      },
      metadata: {
        operation_type: row.operation_type,
        target_type: row.target_type,
        target_id: row.target_id ?? null,
        reason: row.reason,
      },
    }),
    prepareAuditInsert(db, executorId, catalogAudit.action, catalogAudit.entityType, catalogAudit.entityId, {
      id: auditCatId,
      requestId: id,
      guard: execGuard,
      before: catalogAudit.before,
      after: catalogAudit.after,
    }),
    guardStatement(db, guardParts.join(" AND "), guardParams),
  ];

  try {
    await db.batch(statements);
  } catch (err) {
    if (isUniqueConstraintError(err)) {
      throw new ApiError(
        409,
        "Conflicto de unicidad al ejecutar la solicitud (SKU o variante); no se aplico ningun cambio",
        "APPROVAL_CONFLICT",
      );
    }
    if (isApprovalBatchConflict(err)) {
      throw new ApiError(
        409,
        "La solicitud cambio de estado, el objeto fue modificado o la auditoria no pudo registrarse; la ejecucion fue revertida",
        "APPROVAL_CONFLICT",
      );
    }
    throw err;
  }

  return c.json({
    ok: true,
    request: await loadRequestView(db, id),
    result: { entity_type: resultEntityType, entity_id: resultEntityId },
  });
});
