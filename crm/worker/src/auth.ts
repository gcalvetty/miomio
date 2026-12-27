import { Hono } from "hono";
import { getCookie, setCookie, deleteCookie } from "hono/cookie";
import type { Context, Next } from "hono";
import {
  ApiError,
  AppEnv,
  audit,
  newId,
  normalizeDigits,
  normalizeEmail,
  nowIso,
  pbkdf2Hex,
  randomHex,
  readJsonBody,
  requireText,
  sha256Hex,
  timingSafeEqual,
} from "./util";

const SESSION_COOKIE = "mio_crm_session";
const SESSION_TTL_MINUTES = 8 * 60;
const PASSWORD_ITERATIONS = 120000;
const MAX_FAILED_LOGINS = 5;
const LOCK_MINUTES = 15;

export type AuthUser = AppEnv["Variables"]["user"];

function isHttps(c: Context): boolean {
  return new URL(c.req.url).protocol === "https:";
}

export function setSessionCookie(c: Context, token: string, maxAgeSeconds: number) {
  setCookie(c, SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "Lax",
    path: "/",
    secure: isHttps(c),
    maxAge: maxAgeSeconds,
  });
}

export function clearSessionCookie(c: Context) {
  deleteCookie(c, SESSION_COOKIE, { path: "/" });
}

export async function hashPassword(password: string): Promise<{ hash: string; salt: string; iterations: number }> {
  const salt = randomHex(16);
  const hash = await pbkdf2Hex(password, salt, PASSWORD_ITERATIONS);
  return { hash, salt, iterations: PASSWORD_ITERATIONS };
}

export async function verifyPassword(password: string, salt: string, expectedHash: string, iterations: number): Promise<boolean> {
  const actual = await pbkdf2Hex(password, salt, iterations);
  return timingSafeEqual(actual, expectedHash);
}

export async function loadPermissions(db: D1Database, roleId: string): Promise<Set<string>> {
  const rows = await db
    .prepare(
      `SELECT p.code FROM role_permissions rp
       JOIN permissions p ON p.id = rp.permission_id
       WHERE rp.role_id = ?`,
    )
    .bind(roleId)
    .all<{ code: string }>();
  return new Set((rows.results ?? []).map((r: any) => r.code));
}

async function findUserWithRole(db: D1Database, where: string, value: string): Promise<any | null> {
  return db
    .prepare(
      `SELECT u.id, u.first_name, u.last_name, u.phone, u.phone_normalized, u.email, u.email_normalized,
              u.status, u.password_hash, u.password_salt, u.password_iterations,
              u.failed_login_count, u.locked_until, u.must_change_password,
              r.id AS role_id, r.code AS role_code, r.name AS role_name
       FROM users u
       LEFT JOIN user_roles ur ON ur.user_id = u.id AND ur.is_active = 1
       LEFT JOIN roles r ON r.id = ur.role_id
       WHERE ${where} AND u.deleted_at IS NULL
       LIMIT 1`,
    )
    .bind(value)
    .first<any>();
}

async function createSession(c: Context, db: D1Database, userId: string): Promise<string> {
  const token = randomHex(32);
  const tokenHash = await sha256Hex(token);
  const now = new Date();
  const expiresAt = new Date(now.getTime() + SESSION_TTL_MINUTES * 60000).toISOString();
  await db
    .prepare(
      `INSERT INTO sessions (id, user_id, token_hash, created_at, expires_at, last_seen_at, user_agent)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    )
    .bind(newId("ses"), userId, tokenHash, now.toISOString(), expiresAt, now.toISOString(), c.req.header("user-agent") ?? null)
    .run();
  setSessionCookie(c, token, SESSION_TTL_MINUTES * 60);
  return token;
}

export async function requireAuth(c: Context<AppEnv>, next: Next) {
  const token = getCookie(c, SESSION_COOKIE);
  if (!token) throw new ApiError(401, "No autenticado");
  const tokenHash = await sha256Hex(token);
  const now = nowIso();
  const row = await c.env.DB.prepare(
    `SELECT s.id AS session_id, s.expires_at, s.revoked_at,
            u.id, u.first_name, u.last_name, u.phone, u.email, u.status,
            r.id AS role_id, r.code AS role_code, r.name AS role_name
     FROM sessions s
     JOIN users u ON u.id = s.user_id
     LEFT JOIN user_roles ur ON ur.user_id = u.id AND ur.is_active = 1
     LEFT JOIN roles r ON r.id = ur.role_id
     WHERE s.token_hash = ? LIMIT 1`,
  )
    .bind(tokenHash)
    .first<any>();
  if (!row || row.revoked_at || row.expires_at <= now || row.status !== "active" || !row.role_id) {
    throw new ApiError(401, "Sesion invalida o expirada");
  }
  const permissions = await loadPermissions(c.env.DB, row.role_id);
  c.set("user", {
    id: row.id,
    first_name: row.first_name,
    last_name: row.last_name,
    phone: row.phone,
    email: row.email,
    role_code: row.role_code,
    role_name: row.role_name,
  });
  c.set("permissions", permissions);
  c.set("session_id", row.session_id);
  await next();
}

export function requirePerm(permission: string) {
  return async (c: Context<AppEnv>, next: Next) => {
    const perms: Set<string> = c.get("permissions") ?? new Set();
    if (!perms.has(permission)) throw new ApiError(403, `Permiso requerido: ${permission}`);
    await next();
  };
}

export const authRoutes = new Hono<AppEnv>();

authRoutes.get("/status", async (c) => {
  const row = await c.env.DB.prepare(`SELECT count(*) AS n FROM users WHERE deleted_at IS NULL`).first<{ n: number }>();
  return c.json({ bootstrapped: Number(row?.n ?? 0) > 0 });
});

authRoutes.post("/bootstrap", async (c) => {
  const existing = await c.env.DB.prepare(`SELECT count(*) AS n FROM users`).first<{ n: number }>();
  if (Number(existing?.n ?? 0) > 0) throw new ApiError(409, "El sistema ya fue inicializado");
  const body = await readJsonBody(c.req.raw);
  const first_name = requireText(body.first_name, "first_name", 80);
  const last_name = requireText(body.last_name, "last_name", 80);
  const phoneNormalized = normalizeDigits(body.phone);
  if (phoneNormalized.length < 6) throw new ApiError(400, "phone invalido");
  const password = String(body.password ?? "");
  if (password.length < 8) throw new ApiError(400, "La contrasena debe tener al menos 8 caracteres");
  const now = nowIso();
  const userId = newId("usr");
  const pw = await hashPassword(password);
  const email = normalizeEmail(body.email);
  await c.env.DB.prepare(
    `INSERT INTO users (id, first_name, last_name, phone, phone_normalized, email, email_normalized,
       status, must_change_password, password_hash, password_salt, password_iterations, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, 'active', 0, ?, ?, ?, ?, ?)`,
  )
    .bind(userId, first_name, last_name, String(body.phone).trim(), phoneNormalized, body.email ? String(body.email).trim() : null, email, pw.hash, pw.salt, pw.iterations, now, now)
    .run();
  await c.env.DB.prepare(
    `INSERT INTO user_roles (id, user_id, role_id, assigned_at, is_active) VALUES (?, ?, 'role_owner', ?, 1)`,
  )
    .bind(newId("uro"), userId, now)
    .run();
  await audit(c.env.DB, userId, "user.bootstrap", "users", userId, { after: { id: userId, role: "owner" } });
  await createSession(c, c.env.DB, userId);
  return c.json({ ok: true, user: { id: userId, first_name, last_name, phone: String(body.phone).trim(), email, role_code: "owner", role_name: "Propietario" } }, 201);
});

authRoutes.post("/login", async (c) => {
  const body = await readJsonBody(c.req.raw);
  const identifier = String(body.identifier ?? "").trim();
  const password = String(body.password ?? "");
  if (!identifier || !password) throw new ApiError(400, "Credenciales requeridas");
  const isEmail = identifier.includes("@");
  const user = isEmail
    ? await findUserWithRole(c.env.DB, "u.email_normalized = ?", identifier.toLowerCase())
    : await findUserWithRole(c.env.DB, "u.phone_normalized = ?", normalizeDigits(identifier));
  if (!user || !user.password_hash || !user.password_salt) throw new ApiError(401, "Credenciales invalidas");
  const now = new Date();
  if (user.locked_until && new Date(user.locked_until).getTime() > now.getTime()) {
    throw new ApiError(423, "Cuenta bloqueada temporalmente por intentos fallidos");
  }
  if (user.status !== "active") throw new ApiError(403, "Usuario inactivo o bloqueado");
  const ok = await verifyPassword(password, user.password_salt, user.password_hash, user.password_iterations ?? PASSWORD_ITERATIONS);
  if (!ok) {
    const fails = Number(user.failed_login_count ?? 0) + 1;
    const lockUntil = fails >= MAX_FAILED_LOGINS ? new Date(now.getTime() + LOCK_MINUTES * 60000).toISOString() : null;
    await c.env.DB.prepare(`UPDATE users SET failed_login_count = ?, locked_until = ?, updated_at = ? WHERE id = ?`)
      .bind(fails, lockUntil, now.toISOString(), user.id)
      .run();
    await audit(c.env.DB, user.id, "auth.login_failed", "users", user.id, { metadata: { fails } });
    throw new ApiError(401, "Credenciales invalidas");
  }
  await c.env.DB.prepare(
    `UPDATE users SET failed_login_count = 0, locked_until = NULL, last_login_at = ?, updated_at = ? WHERE id = ?`,
  )
    .bind(now.toISOString(), now.toISOString(), user.id)
    .run();
  await createSession(c, c.env.DB, user.id);
  await audit(c.env.DB, user.id, "auth.login", "users", user.id);
  const permissions = await loadPermissions(c.env.DB, user.role_id);
  return c.json({
    ok: true,
    user: {
      id: user.id,
      first_name: user.first_name,
      last_name: user.last_name,
      phone: user.phone,
      email: user.email,
      role_code: user.role_code,
      role_name: user.role_name,
    },
    permissions: [...permissions],
  });
});

authRoutes.post("/logout", async (c) => {
  const token = getCookie(c, SESSION_COOKIE);
  if (token) {
    const tokenHash = await sha256Hex(token);
    await c.env.DB.prepare(`UPDATE sessions SET revoked_at = ? WHERE token_hash = ? AND revoked_at IS NULL`)
      .bind(nowIso(), tokenHash)
      .run();
  }
  clearSessionCookie(c);
  return c.json({ ok: true });
});

authRoutes.get("/me", requireAuth, async (c) => {
  return c.json({
    user: c.get("user"),
    permissions: [...(c.get("permissions") ?? [])],
  });
});

// --- Users management ---

export const userRoutes = new Hono<AppEnv>();
userRoutes.use("*", requireAuth, requirePerm("users.manage"));

userRoutes.get("/", async (c) => {
  const rows = await c.env.DB.prepare(
    `SELECT u.id, u.first_name, u.last_name, u.phone, u.email, u.status, u.must_change_password,
            u.last_login_at, u.created_at,
            r.id AS role_id, r.code AS role_code, r.name AS role_name
     FROM users u
     LEFT JOIN user_roles ur ON ur.user_id = u.id AND ur.is_active = 1
     LEFT JOIN roles r ON r.id = ur.role_id
     WHERE u.deleted_at IS NULL
     ORDER BY u.created_at DESC`,
  ).all();
  return c.json({ users: rows.results ?? [] });
});

userRoutes.get("/roles", async (c) => {
  const rows = await c.env.DB.prepare(`SELECT id, code, name, description FROM roles ORDER BY code`).all();
  return c.json({ roles: rows.results ?? [] });
});

async function getRoleByIdOrCode(db: D1Database, role: string): Promise<any | null> {
  return db.prepare(`SELECT id, code, name FROM roles WHERE id = ? OR code = ? LIMIT 1`).bind(role, role).first();
}

userRoutes.post("/", async (c) => {
  const body = await readJsonBody(c.req.raw);
  const first_name = requireText(body.first_name, "first_name", 80);
  const last_name = requireText(body.last_name, "last_name", 80);
  const phoneRaw = requireText(body.phone, "phone", 40);
  const phoneNormalized = normalizeDigits(phoneRaw);
  if (phoneNormalized.length < 6) throw new ApiError(400, "phone invalido");
  const role = await getRoleByIdOrCode(c.env.DB, String(body.role_code ?? "sales_staff"));
  if (!role) throw new ApiError(400, "Rol invalido");
  const password = String(body.password ?? "");
  if (password.length < 8) throw new ApiError(400, "La contrasena debe tener al menos 8 caracteres");
  const emailNorm = normalizeEmail(body.email);
  const dup = await c.env.DB.prepare(
    `SELECT id FROM users WHERE phone_normalized = ? OR (? IS NOT NULL AND email_normalized = ?) LIMIT 1`,
  )
    .bind(phoneNormalized, emailNorm, emailNorm)
    .first<any>();
  if (dup) throw new ApiError(409, "Ya existe un usuario con ese telefono o email");
  const now = nowIso();
  const userId = newId("usr");
  const pw = await hashPassword(password);
  const emailStored = body.email ? String(body.email).trim() : null;
  await c.env.DB.prepare(
    `INSERT INTO users (id, first_name, last_name, phone, phone_normalized, email, email_normalized,
       status, must_change_password, password_hash, password_salt, password_iterations, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?, ?)`,
  )
    .bind(userId, first_name, last_name, phoneRaw, phoneNormalized, emailStored, emailNorm, body.status ?? "active", pw.hash, pw.salt, pw.iterations, now, now)
    .run();
  await c.env.DB.prepare(
    `INSERT INTO user_roles (id, user_id, role_id, assigned_at, assigned_by_user_id, is_active) VALUES (?, ?, ?, ?, ?, 1)`,
  )
    .bind(newId("uro"), userId, role.id, now, c.get("user").id)
    .run();
  await audit(c.env.DB, c.get("user").id, "user.create", "users", userId, { after: { id: userId, role_code: role.code, status: body.status ?? "active" } });
  return c.json({ ok: true, id: userId }, 201);
});

userRoutes.patch("/:id", async (c) => {
  const id = c.req.param("id");
  const existing = await c.env.DB.prepare(`SELECT * FROM users WHERE id = ? AND deleted_at IS NULL`).bind(id).first<any>();
  if (!existing) throw new ApiError(404, "Usuario no encontrado");
  const body = await readJsonBody(c.req.raw);
  const actor = c.get("user");
  const before: any = { status: existing.status };
  const updates: string[] = [];
  const params: any[] = [];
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
    const phoneNormalized = normalizeDigits(phoneRaw);
    const dup = await c.env.DB.prepare(`SELECT id FROM users WHERE phone_normalized = ? AND id <> ?`).bind(phoneNormalized, id).first();
    if (dup) throw new ApiError(409, "Telefono ya registrado");
    updates.push("phone = ?", "phone_normalized = ?");
    params.push(phoneRaw, phoneNormalized);
  }
  if (body.email !== undefined) {
    const emailNorm = normalizeEmail(body.email);
    if (emailNorm) {
      const dup = await c.env.DB.prepare(`SELECT id FROM users WHERE email_normalized = ? AND id <> ?`).bind(emailNorm, id).first();
      if (dup) throw new ApiError(409, "Email ya registrado");
    }
    updates.push("email = ?", "email_normalized = ?");
    params.push(body.email ? String(body.email).trim() : null, emailNorm);
  }
  if (body.status !== undefined) {
    if (!["active", "inactive", "blocked", "pending"].includes(body.status)) throw new ApiError(400, "Estado invalido");
    if (id === actor.id && body.status !== "active") throw new ApiError(400, "No puede desactivar su propia cuenta");
    updates.push("status = ?");
    params.push(body.status);
  }
  if (body.password !== undefined) {
    const password = String(body.password ?? "");
    if (password.length < 8) throw new ApiError(400, "La contrasena debe tener al menos 8 caracteres");
    const pw = await hashPassword(password);
    updates.push("password_hash = ?", "password_salt = ?", "password_iterations = ?", "must_change_password = 1", "failed_login_count = 0", "locked_until = NULL");
    params.push(pw.hash, pw.salt, pw.iterations);
    await c.env.DB.prepare(`UPDATE sessions SET revoked_at = ? WHERE user_id = ? AND revoked_at IS NULL`).bind(nowIso(), id).run();
  }
  if (updates.length > 0) {
    updates.push("updated_at = ?");
    params.push(nowIso(), id);
    await c.env.DB.prepare(`UPDATE users SET ${updates.join(", ")} WHERE id = ?`).bind(...params).run();
  }
  if (body.role_code !== undefined) {
    const role = await getRoleByIdOrCode(c.env.DB, String(body.role_code));
    if (!role) throw new ApiError(400, "Rol invalido");
    if (id === actor.id && role.code !== "owner") throw new ApiError(400, "No puede quitarse el rol propietario a si mismo");
    const now = nowIso();
    await c.env.DB.batch([
      c.env.DB.prepare(`UPDATE user_roles SET is_active = 0, revoked_at = ? WHERE user_id = ? AND is_active = 1`).bind(now, id),
      c.env.DB.prepare(`INSERT INTO user_roles (id, user_id, role_id, assigned_at, assigned_by_user_id, is_active) VALUES (?, ?, ?, ?, ?, 1)`).bind(newId("uro"), id, role.id, now, actor.id),
    ]);
  }
  await audit(c.env.DB, actor.id, "user.update", "users", id, { before, after: { fields: Object.keys(body) } });
  return c.json({ ok: true });
});
