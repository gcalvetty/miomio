// Shared utilities for MIO MIO CRM worker (local MVP)
export type Env = {
  DB: D1Database;
  ENVIRONMENT?: string;
  IMAGES?: R2Bucket;
  // Clave de cifrado para secretos MFA (AES-GCM). En produccion debe
  // configurarse como secreto del Worker; dev/test usan una clave local.
  AUTH_ENCRYPTION_KEY?: string;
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
    must_change_password: boolean;
    mfa_enabled?: boolean;
  };
  permissions: Set<string>;
  session_id: string;
  session_mfa_verified: boolean;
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
  code?: string;
  constructor(status: number, message: string, code?: string) {
    super(message);
    this.status = status;
    this.code = code;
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

// Coincide con segmentos sensibles (no con banderas como mfa_enabled o
// recovery_codes_count, que son evidencia util y no secretos).
const SENSITIVE_AUDIT_KEY_RE = /(^|_)(password|passwd|secret|token|cookie|authorization|otp|recovery_codes?|totp|salt|credentials?|hash|private_key|api_key|encryption_key)($|_)/i;

// Redacta claves sensibles antes de persistir cualquier evidencia de auditoria.
export function sanitizeForAudit(value: unknown, depth = 0): unknown {
  if (value === undefined || value === null) return value;
  if (depth > 6) return "[TRUNCATED]";
  if (typeof value === "string") return value.length > 2000 ? `${value.slice(0, 2000)}...` : value;
  if (typeof value === "number" || typeof value === "boolean") return value;
  if (Array.isArray(value)) return value.slice(0, 100).map((item) => sanitizeForAudit(item, depth + 1));
  if (typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
      if (SENSITIVE_AUDIT_KEY_RE.test(key)) {
        out[key] = "[REDACTED]";
      } else {
        out[key] = sanitizeForAudit(val, depth + 1);
      }
    }
    return out;
  }
  return String(value);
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
        safeJson(sanitizeForAudit(opts?.before)),
        safeJson(sanitizeForAudit(opts?.after)),
        safeJson(sanitizeForAudit(opts?.metadata)),
      )
      .run();
  } catch (err) {
    // Audit must not crash primary operation, but log to console for visibility
    console.error("audit_failed", action, entityType, entityId, err);
  }
}

// Inserta auditoria como sentencia preparada (para incluirla en un batch D1
// transaccional). Si se pasa `guard`, la fila solo se inserta cuando la
// subconsulta EXISTS asociada se cumple. No modifica el comportamiento
// best-effort de audit() para el resto de modulos.
export function prepareAuditInsert(
  db: D1Database,
  actorUserId: string | null,
  action: string,
  entityType: string,
  entityId: string,
  opts?: {
    before?: unknown;
    after?: unknown;
    metadata?: unknown;
    requestId?: string | null;
    id?: string;
    guard?: { whereExistsSql: string; params: any[] };
  },
): D1PreparedStatement {
  const values = [
    opts?.id ?? newId("aud"),
    actorUserId,
    action,
    entityType,
    entityId,
    opts?.requestId ?? null,
    safeJson(sanitizeForAudit(opts?.before)),
    safeJson(sanitizeForAudit(opts?.after)),
    safeJson(sanitizeForAudit(opts?.metadata)),
  ];
  if (opts?.guard) {
    return db
      .prepare(
        `INSERT INTO audit_logs (id, actor_user_id, action, entity_type, entity_id, request_id, before_json, after_json, metadata_json)
         SELECT ?, ?, ?, ?, ?, ?, ?, ?, ?
         WHERE EXISTS (${opts.guard.whereExistsSql})`,
      )
      .bind(...values, ...opts.guard.params);
  }
  return db
    .prepare(
      `INSERT INTO audit_logs (id, actor_user_id, action, entity_type, entity_id, request_id, before_json, after_json, metadata_json)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .bind(...values);
}

// Auditoria fail-closed: propaga el error si no se puede persistir el evento.
export async function auditStrict(
  db: D1Database,
  actorUserId: string | null,
  action: string,
  entityType: string,
  entityId: string,
  opts?: { before?: unknown; after?: unknown; metadata?: unknown; requestId?: string | null },
): Promise<void> {
  await prepareAuditInsert(db, actorUserId, action, entityType, entityId, opts).run();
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

export function isDevelopment(env: Env): boolean {
  return (env.ENVIRONMENT ?? "development").toLowerCase() === "development";
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary);
}

function base64ToBytes(value: string): Uint8Array {
  const binary = atob(value);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) out[i] = binary.charCodeAt(i);
  return out;
}

async function authEncryptionKey(env: Env): Promise<CryptoKey> {
  const configured = String(env.AUTH_ENCRYPTION_KEY ?? "").trim();
  if (!configured && isProduction(env)) {
    throw new ApiError(500, "Cifrado de secretos no configurado");
  }
  const material = configured || "mio-mio-crm-local-dev-encryption-key-not-for-production";
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(material));
  return crypto.subtle.importKey("raw", digest, { name: "AES-GCM" }, false, ["encrypt", "decrypt"]);
}

// Cifra secretos en reposo (p. ej. semilla TOTP) con AES-256-GCM.
export async function encryptSecret(env: Env, plaintext: string): Promise<string> {
  const key = await authEncryptionKey(env);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ciphertext = new Uint8Array(
    await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, new TextEncoder().encode(plaintext)),
  );
  const combined = new Uint8Array(iv.length + ciphertext.length);
  combined.set(iv, 0);
  combined.set(ciphertext, iv.length);
  return `v1:${bytesToBase64(combined)}`;
}

export async function decryptSecret(env: Env, payload: string): Promise<string> {
  if (!payload.startsWith("v1:")) throw new ApiError(500, "Secreto almacenado invalido");
  const combined = base64ToBytes(payload.slice(3));
  if (combined.length <= 12) throw new ApiError(500, "Secreto almacenado invalido");
  const key = await authEncryptionKey(env);
  const iv = combined.slice(0, 12);
  const ciphertext = combined.slice(12);
  const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv }, key, ciphertext);
  return new TextDecoder().decode(plain);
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
