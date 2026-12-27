// Shared utilities for MIO MIO CRM worker (local MVP)
export type Env = {
  DB: D1Database;
  ENVIRONMENT?: string;
  IMAGES?: R2Bucket;
};

export type AppVariables = {
  user: {
    id: string;
    first_name: string;
    last_name: string;
    phone: string;
    email: string | null;
    role_code: string;
    role_name: string;
  };
  permissions: Set<string>;
  session_id: string;
  portal_customer?: {
    id: string;
    ci: string;
    first_name: string;
    last_name: string;
    phone: string;
    email: string | null;
  };
};

export type AppEnv = { Bindings: Env; Variables: AppVariables };

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export const nowIso = () => new Date().toISOString();

export function newId(prefix: string): string {
  return `${prefix}_${crypto.randomUUID().replace(/-/g, "").slice(0, 20)}`;
}

export function normalizeDigits(value: unknown): string {
  return String(value ?? "").replace(/\D+/g, "");
}

export function normalizeEmail(value: unknown): string | null {
  const v = String(value ?? "").trim().toLowerCase();
  return v || null;
}

export function normalizeCode(value: unknown): string {
  return String(value ?? "").trim().toUpperCase().replace(/\s+/g, "");
}

export function cleanText(value: unknown): string {
  return String(value ?? "").trim().replace(/\s+/g, " ");
}

export function asInt(value: unknown, field: string, opts?: { min?: number; max?: number }): number {
  const n = typeof value === "number" ? value : Number(String(value ?? "").trim());
  if (!Number.isInteger(n)) throw new ApiError(400, `${field} debe ser un numero entero`);
  if (opts?.min !== undefined && n < opts.min) throw new ApiError(400, `${field} debe ser >= ${opts.min}`);
  if (opts?.max !== undefined && n > opts.max) throw new ApiError(400, `${field} debe ser <= ${opts.max}`);
  return n;
}

export function requireText(value: unknown, field: string, max = 200): string {
  const v = cleanText(value);
  if (!v) throw new ApiError(400, `${field} es obligatorio`);
  if (v.length > max) throw new ApiError(400, `${field} excede ${max} caracteres`);
  return v;
}

export function optionalText(value: unknown, max = 500): string | null {
  const v = cleanText(value);
  if (!v) return null;
  return v.slice(0, max);
}

export function addMinutesIso(minutes: number, from = new Date()): string {
  return new Date(from.getTime() + minutes * 60000).toISOString();
}

export function addMonthsIso(months: number, from = new Date()): string {
  const d = new Date(from.getTime());
  const day = d.getUTCDate();
  d.setUTCMonth(d.getUTCMonth() + months);
  // clamp end-of-month overflow
  if (d.getUTCDate() < day) d.setUTCDate(0);
  return d.toISOString();
}

export function monthKey(iso: string): string {
  return iso.slice(0, 7);
}

export async function readJsonBody<T = Record<string, any>>(request: Request): Promise<T> {
  try {
    const text = await request.text();
    if (!text) return {} as T;
    const parsed = JSON.parse(text);
    if (parsed === null || typeof parsed !== "object") throw new Error("not object");
    return parsed as T;
  } catch {
    throw new ApiError(400, "JSON invalido");
  }
}

export function safeJson(value: unknown): string | null {
  if (value === undefined || value === null) return null;
  try {
    return JSON.stringify(value);
  } catch {
    return null;
  }
}

export async function audit(
  db: D1Database,
  actorUserId: string | null,
  action: string,
  entityType: string,
  entityId: string,
  opts?: { before?: unknown; after?: unknown; metadata?: unknown },
): Promise<void> {
  try {
    await db
      .prepare(
        `INSERT INTO audit_logs (id, actor_user_id, action, entity_type, entity_id, before_json, after_json, metadata_json)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .bind(
        newId("aud"),
        actorUserId,
        action,
        entityType,
        entityId,
        safeJson(opts?.before),
        safeJson(opts?.after),
        safeJson(opts?.metadata),
      )
      .run();
  } catch (err) {
    // Audit must not crash primary operation, but log to console for visibility
    console.error("audit_failed", action, entityType, entityId, err);
  }
}

export async function notify(
  db: D1Database,
  type: string,
  title: string,
  body: string,
  opts?: { severity?: "info" | "important" | "warning"; entity_type?: string; entity_id?: string },
): Promise<void> {
  await db
    .prepare(
      `INSERT INTO notifications (id, type, title, body, severity, status, entity_type, entity_id)
       VALUES (?, ?, ?, ?, ?, 'new', ?, ?)`,
    )
    .bind(
      newId("ntf"),
      type,
      title,
      body,
      opts?.severity ?? "info",
      opts?.entity_type ?? null,
      opts?.entity_id ?? null,
    )
    .run();
}

export async function sha256Hex(value: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function bytesToHex(buf: ArrayBuffer): string {
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function hexToBytes(hex: string): Uint8Array {
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  return out;
}

export async function pbkdf2Hex(secret: string, saltHex: string, iterations: number, bits = 256): Promise<string> {
  const keyMaterial = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "PBKDF2" },
    false,
    ["deriveBits"],
  );
  const bitsBuf = await crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt: hexToBytes(saltHex) as BufferSource, iterations },
    keyMaterial,
    bits,
  );
  return bytesToHex(bitsBuf);
}

export function randomHex(bytes = 32): string {
  const arr = new Uint8Array(bytes);
  crypto.getRandomValues(arr);
  return [...arr].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export function isProduction(env: Env): boolean {
  return (env.ENVIRONMENT ?? "development").toLowerCase() === "production";
}

export async function getOpenCashSession(db: D1Database): Promise<any | null> {
  return db.prepare(`SELECT * FROM cash_sessions WHERE status = 'open' ORDER BY opened_at DESC LIMIT 1`).first();
}

export function roleLabel(code: string): string {
  switch (code) {
    case "owner":
      return "Propietario";
    case "superadmin":
      return "Superadministrador";
    case "admin_general":
      return "Administrador general";
    case "sales_staff":
      return "Personal de ventas";
    default:
      return code;
  }
}
