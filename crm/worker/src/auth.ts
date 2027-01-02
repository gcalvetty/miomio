import { Hono } from "hono";
import { getCookie, setCookie, deleteCookie } from "hono/cookie";
import type { Context, Next } from "hono";
import {
  ApiError,
  AppEnv,
  addMinutesIso,
  audit,
  decryptSecret,
  encryptSecret,
  newId,
  normalizeDigits,
  normalizeEmail,
  notify,
  nowIso,
  pbkdf2Hex,
  randomHex,
  readJsonBody,
  requireText,
  sha256Hex,
  timingSafeEqual,
} from "./util";
import {
  TOTP_DIGITS,
  TOTP_PERIOD_SECONDS,
  generateRecoveryCodes,
  generateTotpSecret,
  hashRecoveryCode,
  normalizeRecoveryCode,
  verifyTotpCode,
} from "./mfa";

const SESSION_COOKIE = "mio_crm_session";
const SESSION_TTL_MINUTES = 8 * 60;
const SESSION_IDLE_MINUTES = 60;
const PASSWORD_ITERATIONS = 120000;
const MAX_FAILED_LOGINS = 5;
const LOCK_MINUTES = 15;
const MFA_CHALLENGE_TTL_MINUTES = 5;
const MFA_PENDING_TTL_MINUTES = 15;
const MFA_ISSUER = "MIO MIO CRM";
const RECOVERY_CODE_COUNT = 10;
const PRIVILEGED_ROLES = new Set(["owner", "superadmin", "admin_general"]);

const RESTRICTED_AUTH_PATHS = new Set([
  "/api/auth/me",
  "/api/auth/change-password",
  "/api/auth/logout",
  "/api/auth/mfa/setup",
  "/api/auth/mfa/enable",
]);

export type AuthUser = AppEnv["Variables"]["user"];

function isHttps(c: Context): boolean {
  return new URL(c.req.url).protocol === "https:";
}

function clientIp(c: Context): string | null {
  const cf = c.req.header("cf-connecting-ip");
  if (cf) return cf;
  const xff = c.req.header("x-forwarded-for");
  if (xff) return xff.split(",")[0].trim() || null;
  return null;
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
  deleteCookie(c, SESSION_COOKIE, {
    httpOnly: true,
    sameSite: "Lax",
    path: "/",
    secure: isHttps(c),
  });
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

async function burnPasswordTime(password: string): Promise<void> {
  await pbkdf2Hex(password, "00112233445566778899aabbccddeeff", PASSWORD_ITERATIONS);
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

export function isPrivilegedRole(roleCode: string, permissions?: Set<string>): boolean {
  if (PRIVILEGED_ROLES.has(roleCode)) return true;
  if (permissions) {
    return permissions.has("users.manage") || permissions.has("settings.manage");
  }
  return false;
}

async function findUserWithRole(db: D1Database, where: string, value: string): Promise<any | null> {
  return db
    .prepare(
      `SELECT u.id, u.first_name, u.last_name, u.phone, u.phone_normalized, u.email, u.email_normalized,
              u.status, u.password_hash, u.password_salt, u.password_iterations,
              u.failed_login_count, u.locked_until, u.must_change_password,
              u.mfa_enabled, u.mfa_secret, u.mfa_last_used_step, u.mfa_pending_secret, u.mfa_pending_created_at,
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

async function findUserByIdentifier(db: D1Database, identifier: string): Promise<any | null> {
  const raw = String(identifier ?? "").trim();
  if (!raw) return null;
  if (raw.includes("@")) {
    return findUserWithRole(db, "u.email_normalized = ?", raw.toLowerCase());
  }
  return findUserWithRole(db, "u.phone_normalized = ?", normalizeDigits(raw));
}

function serializeAuthUser(user: any) {
  return {
    id: user.id,
    first_name: user.first_name,
    last_name: user.last_name,
    phone: user.phone,
    email: user.email,
    role_code: user.role_code,
    role_name: user.role_name,
    must_change_password: Number(user.must_change_password ?? 0) === 1,
    mfa_enabled: Number(user.mfa_enabled ?? 0) === 1,
  };
}

async function createSession(
  c: Context,
  db: D1Database,
  userId: string,
  opts?: { mfaVerified?: boolean },
): Promise<{ token: string; sessionId: string }> {
  const token = randomHex(32);
  const tokenHash = await sha256Hex(token);
  const now = new Date();
  const nowValue = now.toISOString();
  const expiresAt = addMinutesIso(SESSION_TTL_MINUTES, now);
  const sessionId = newId("ses");
  await db
    .prepare(
      `INSERT INTO sessions (id, user_id, token_hash, created_at, expires_at, last_seen_at, ip, user_agent, mfa_verified)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .bind(
      sessionId,
      userId,
      tokenHash,
      nowValue,
      expiresAt,
      nowValue,
      clientIp(c),
      c.req.header("user-agent") ?? null,
      opts?.mfaVerified ? 1 : 0,
    )
    .run();
  setSessionCookie(c, token, SESSION_TTL_MINUTES * 60);
  return { token, sessionId };
}

async function revokeUserSessions(
  db: D1Database,
  userId: string,
  opts: { reason: string; byUserId?: string | null; exceptSessionId?: string | null; now?: string },
): Promise<number> {
  const now = opts.now ?? nowIso();
  const clauses = ["user_id = ?", "revoked_at IS NULL"];
  const params: any[] = [now, opts.byUserId ?? null, opts.reason, userId];
  if (opts.exceptSessionId) {
    clauses.push("id <> ?");
    params.push(opts.exceptSessionId);
  }
  const res = await db
    .prepare(
      `UPDATE sessions
       SET revoked_at = ?, revoked_by_user_id = ?, revoke_reason = ?
       WHERE ${clauses.join(" AND ")}`,
    )
    .bind(...params)
    .run();
  return Number((res as any)?.meta?.changes ?? 0);
}

async function registerFailedAttempt(
  db: D1Database,
  user: { id: string; failed_login_count?: number | null; locked_until?: string | null },
  now: Date,
): Promise<{ fails: number; lockUntil: string | null }> {
  const lockExpired = user.locked_until ? new Date(user.locked_until).getTime() <= now.getTime() : false;
  const previous = lockExpired ? 0 : Number(user.failed_login_count ?? 0);
  const fails = previous + 1;
  const lockUntil = fails >= MAX_FAILED_LOGINS ? addMinutesIso(LOCK_MINUTES, now) : null;
  await db
    .prepare(`UPDATE users SET failed_login_count = ?, locked_until = ?, updated_at = ? WHERE id = ?`)
    .bind(fails, lockUntil, now.toISOString(), user.id)
    .run();
  return { fails, lockUntil };
}

async function createMfaChallenge(
  c: Context,
  db: D1Database,
  userId: string,
): Promise<{ token: string; expiresAt: string }> {
  const token = randomHex(32);
  const tokenHash = await sha256Hex(token);
  const now = new Date();
  const expiresAt = addMinutesIso(MFA_CHALLENGE_TTL_MINUTES, now);
  await db
    .prepare(
      `INSERT INTO mfa_challenges (id, user_id, token_hash, purpose, expires_at, attempts, max_attempts, ip, user_agent, created_at)
       VALUES (?, ?, ?, 'login', ?, 0, ?, ?, ?, ?)`,
    )
    .bind(
      newId("mfc"),
      userId,
      tokenHash,
      expiresAt,
      MAX_FAILED_LOGINS,
      clientIp(c),
      c.req.header("user-agent") ?? null,
      now.toISOString(),
    )
    .run();
  return { token, expiresAt };
}

async function verifyRecoveryCodeForUser(
  db: D1Database,
  userId: string,
  codeInput: string,
  ip: string | null,
): Promise<string | null> {
  const normalized = normalizeRecoveryCode(codeInput);
  if (normalized.length < 12) return null;
  const rows = await db
    .prepare(
      `SELECT id, code_hash, salt FROM user_recovery_codes
       WHERE user_id = ? AND used_at IS NULL AND revoked_at IS NULL`,
    )
    .bind(userId)
    .all<any>();
  const now = nowIso();
  for (const row of rows.results ?? []) {
    const candidate = await hashRecoveryCode(normalized, row.salt);
    if (!timingSafeEqual(candidate.hash, row.code_hash)) continue;
    const res = await db
      .prepare(
        `UPDATE user_recovery_codes SET used_at = ?, used_ip = ?
         WHERE id = ? AND used_at IS NULL AND revoked_at IS NULL`,
      )
      .bind(now, ip, row.id)
      .run();
    if (Number((res as any)?.meta?.changes ?? 0) === 1) return row.id;
    return null; // consumido concurrentemente
  }
  return null;
}

async function issueRecoveryCodes(db: D1Database, userId: string): Promise<string[]> {
  const now = nowIso();
  await db
    .prepare(`UPDATE user_recovery_codes SET revoked_at = ? WHERE user_id = ? AND used_at IS NULL AND revoked_at IS NULL`)
    .bind(now, userId)
    .run();
  const batchId = newId("rcb");
  const codes = generateRecoveryCodes(RECOVERY_CODE_COUNT);
  const statements = [];
  for (const code of codes) {
    const hashed = await hashRecoveryCode(code);
    statements.push(
      db
        .prepare(
          `INSERT INTO user_recovery_codes (id, user_id, batch_id, code_hash, salt, created_at)
           VALUES (?, ?, ?, ?, ?, ?)`,
        )
        .bind(newId("rcv"), userId, batchId, hashed.hash, hashed.salt, now),
    );
  }
  await db.batch(statements);
  return codes;
}

async function notifySecurity(db: D1Database, title: string, body: string, entityId: string) {
  await notify(db, "security_alert", title, body, {
    severity: "warning",
    entity_type: "users",
    entity_id: entityId,
  });
}

export async function requireAuth(c: Context<AppEnv>, next: Next) {
  const token = getCookie(c, SESSION_COOKIE);
  if (!token) throw new ApiError(401, "No autenticado");
  const tokenHash = await sha256Hex(token);
  const now = new Date();
  const nowValue = now.toISOString();
  const row = await c.env.DB.prepare(
    `SELECT s.id AS session_id, s.expires_at, s.revoked_at, s.last_seen_at, s.mfa_verified,
            s.created_at AS session_created_at,
            u.id, u.first_name, u.last_name, u.phone, u.email, u.status, u.must_change_password, u.mfa_enabled,
            r.id AS role_id, r.code AS role_code, r.name AS role_name
     FROM sessions s
     JOIN users u ON u.id = s.user_id
     LEFT JOIN user_roles ur ON ur.user_id = u.id AND ur.is_active = 1
     LEFT JOIN roles r ON r.id = ur.role_id
     WHERE s.token_hash = ? LIMIT 1`,
  )
    .bind(tokenHash)
    .first<any>();
  if (!row || row.revoked_at || row.expires_at <= nowValue || row.status !== "active" || !row.role_id) {
    throw new ApiError(401, "Sesion invalida o expirada");
  }
  const lastSeen = row.last_seen_at ?? row.session_created_at ?? nowValue;
  if (now.getTime() - new Date(lastSeen).getTime() > SESSION_IDLE_MINUTES * 60000) {
    await c.env.DB.prepare(`UPDATE sessions SET revoked_at = ?, revoke_reason = 'idle_timeout' WHERE id = ? AND revoked_at IS NULL`)
      .bind(nowValue, row.session_id)
      .run();
    throw new ApiError(401, "Sesion expirada por inactividad");
  }
  const permissions = await loadPermissions(c.env.DB, row.role_id);
  const mustChangePassword = Number(row.must_change_password ?? 0) === 1;
  const mfaEnabled = Number(row.mfa_enabled ?? 0) === 1;
  const privileged = isPrivilegedRole(row.role_code, permissions);
  if (privileged && mfaEnabled && Number(row.mfa_verified ?? 0) !== 1) {
    throw new ApiError(401, "La sesion requiere verificacion MFA", "MFA_REQUIRED");
  }
  c.set("user", {
    id: row.id,
    first_name: row.first_name,
    last_name: row.last_name,
    phone: row.phone,
    email: row.email,
    role_code: row.role_code,
    role_name: row.role_name,
    must_change_password: mustChangePassword,
    mfa_enabled: mfaEnabled,
  });
  c.set("permissions", permissions);
  c.set("session_id", row.session_id);
  c.set("session_mfa_verified", Number(row.mfa_verified ?? 0) === 1);
  const path = new URL(c.req.url).pathname;
  if (privileged && !mfaEnabled && !RESTRICTED_AUTH_PATHS.has(path)) {
    throw new ApiError(403, "Debe configurar autenticacion multifactor antes de continuar", "MFA_ENROLLMENT_REQUIRED");
  }
  if (mustChangePassword && !RESTRICTED_AUTH_PATHS.has(path)) {
    throw new ApiError(403, "Debe cambiar su contrasena antes de continuar", "PASSWORD_CHANGE_REQUIRED");
  }
  await c.env.DB.prepare(`UPDATE sessions SET last_seen_at = ? WHERE id = ? AND revoked_at IS NULL`)
    .bind(nowValue, row.session_id)
    .run();
  await next();
}

export function requirePerm(permission: string) {
  return async (c: Context<AppEnv>, next: Next) => {
    const perms: Set<string> = c.get("permissions") ?? new Set();
    if (!perms.has(permission)) {
      const actor = c.get("user");
      await audit(c.env.DB, actor?.id ?? null, "authz.denied", "permissions", permission, {
        metadata: { path: new URL(c.req.url).pathname, method: c.req.method },
      });
      throw new ApiError(403, `Permiso requerido: ${permission}`);
    }
    await next();
  };
}

export function requireAnyPerm(permissions: string[]) {
  return async (c: Context<AppEnv>, next: Next) => {
    const perms: Set<string> = c.get("permissions") ?? new Set();
    if (!permissions.some((p) => perms.has(p))) {
      const actor = c.get("user");
      await audit(c.env.DB, actor?.id ?? null, "authz.denied", "permissions", permissions.join("|"), {
        metadata: { path: new URL(c.req.url).pathname, method: c.req.method },
      });
      throw new ApiError(403, `Permiso requerido: ${permissions.join(" o ")}`);
    }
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
       status, must_change_password, password_hash, password_salt, password_iterations, password_changed_at, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, 'active', 0, ?, ?, ?, ?, ?, ?)`,
  )
    .bind(userId, first_name, last_name, String(body.phone).trim(), phoneNormalized, body.email ? String(body.email).trim() : null, email, pw.hash, pw.salt, pw.iterations, now, now, now)
    .run();
  await c.env.DB.prepare(
    `INSERT INTO user_roles (id, user_id, role_id, assigned_at, is_active) VALUES (?, ?, 'role_owner', ?, 1)`,
  )
    .bind(newId("uro"), userId, now)
    .run();
  await audit(c.env.DB, userId, "user.bootstrap", "users", userId, { after: { id: userId, role: "owner", mfa_enrollment_required: true } });
  await createSession(c, c.env.DB, userId, { mfaVerified: false });
  const permissions = await loadPermissions(c.env.DB, "role_owner");
  return c.json(
    {
      ok: true,
      user: {
        id: userId,
        first_name,
        last_name,
        phone: String(body.phone).trim(),
        email,
        role_code: "owner",
        role_name: "Propietario",
        must_change_password: false,
        mfa_enabled: false,
      },
      permissions: [...permissions],
      mfa_enrollment_required: true,
    },
    201,
  );
});

authRoutes.post("/login", async (c) => {
  const body = await readJsonBody(c.req.raw);
  const identifier = String(body.identifier ?? "").trim();
  const password = String(body.password ?? "");
  if (!identifier || !password) throw new ApiError(400, "Credenciales requeridas");
  const user = await findUserByIdentifier(c.env.DB, identifier);
  if (!user || !user.password_hash || !user.password_salt) {
    await burnPasswordTime(password);
    throw new ApiError(401, "Credenciales invalidas");
  }
  const now = new Date();
  if (user.locked_until && new Date(user.locked_until).getTime() > now.getTime()) {
    throw new ApiError(423, "Cuenta bloqueada temporalmente por intentos fallidos");
  }
  if (user.status !== "active") throw new ApiError(403, "Usuario inactivo o bloqueado");
  const ok = await verifyPassword(password, user.password_salt, user.password_hash, user.password_iterations ?? PASSWORD_ITERATIONS);
  if (!ok) {
    const attempt = await registerFailedAttempt(c.env.DB, user, now);
    await audit(c.env.DB, user.id, "auth.login_failed", "users", user.id, {
      metadata: { fails: attempt.fails, locked: Boolean(attempt.lockUntil) },
    });
    throw new ApiError(401, "Credenciales invalidas");
  }
  if (!user.role_id) throw new ApiError(403, "Usuario sin rol activo");
  await c.env.DB.prepare(
    `UPDATE users SET failed_login_count = 0, locked_until = NULL, updated_at = ? WHERE id = ?`,
  )
    .bind(now.toISOString(), user.id)
    .run();
  const permissions = await loadPermissions(c.env.DB, user.role_id);
  const privileged = isPrivilegedRole(user.role_code, permissions);
  const mfaEnabled = Number(user.mfa_enabled ?? 0) === 1;

  if (mfaEnabled) {
    const challenge = await createMfaChallenge(c, c.env.DB, user.id);
    await audit(c.env.DB, user.id, "auth.mfa_challenge", "users", user.id, {
      metadata: { expires_at: challenge.expiresAt },
    });
    return c.json({
      ok: true,
      mfa_required: true,
      challenge_token: challenge.token,
      expires_in_minutes: MFA_CHALLENGE_TTL_MINUTES,
      methods: ["totp", "recovery_code"],
    });
  }

  const nowValue = now.toISOString();
  await c.env.DB.prepare(`UPDATE users SET last_login_at = ?, updated_at = ? WHERE id = ?`)
    .bind(nowValue, nowValue, user.id)
    .run();
  if (privileged) {
    await createSession(c, c.env.DB, user.id, { mfaVerified: false });
    await audit(c.env.DB, user.id, "auth.login", "users", user.id, {
      metadata: { mfa: "enrollment_pending" },
    });
    return c.json({
      ok: true,
      user: serializeAuthUser(user),
      permissions: [...permissions],
      mfa_enrollment_required: true,
    });
  }
  await createSession(c, c.env.DB, user.id, { mfaVerified: true });
  await audit(c.env.DB, user.id, "auth.login", "users", user.id, { metadata: { mfa: "not_required" } });
  return c.json({
    ok: true,
    user: serializeAuthUser(user),
    permissions: [...permissions],
    mfa_enrollment_required: false,
  });
});

authRoutes.post("/mfa/verify", async (c) => {
  const body = await readJsonBody(c.req.raw);
  const challengeToken = String(body.challenge_token ?? "").trim();
  const rawCode = String(body.code ?? "").replace(/\s+/g, "");
  const rawRecovery = String(body.recovery_code ?? "").replace(/\s+/g, "");
  if (!challengeToken) throw new ApiError(400, "Desafio MFA requerido");
  const challengeHash = await sha256Hex(challengeToken);
  const now = new Date();
  const nowValue = now.toISOString();
  const row = await c.env.DB.prepare(
    `SELECT ch.id AS challenge_id, ch.expires_at, ch.consumed_at, ch.attempts, ch.max_attempts,
            u.id, u.first_name, u.last_name, u.phone, u.email, u.status, u.must_change_password,
            u.mfa_enabled, u.mfa_secret, u.mfa_last_used_step, u.failed_login_count, u.locked_until,
            r.id AS role_id, r.code AS role_code, r.name AS role_name
     FROM mfa_challenges ch
     JOIN users u ON u.id = ch.user_id
     LEFT JOIN user_roles ur ON ur.user_id = u.id AND ur.is_active = 1
     LEFT JOIN roles r ON r.id = ur.role_id
     WHERE ch.token_hash = ? LIMIT 1`,
  )
    .bind(challengeHash)
    .first<any>();
  if (!row || row.consumed_at || row.expires_at <= nowValue || Number(row.attempts) >= Number(row.max_attempts)) {
    throw new ApiError(401, "Desafio MFA invalido o expirado");
  }
  if (row.status !== "active" || !row.role_id) throw new ApiError(401, "Usuario no disponible");
  if (!Number(row.mfa_enabled ?? 0) || !row.mfa_secret) {
    throw new ApiError(401, "MFA no esta activo para esta cuenta");
  }
  if (row.locked_until && new Date(row.locked_until).getTime() > now.getTime()) {
    throw new ApiError(429, "Cuenta bloqueada temporalmente por intentos fallidos");
  }

  const permissions = await loadPermissions(c.env.DB, row.role_id);
  const purpose: "totp" | "recovery_code" = rawRecovery || (rawCode.length > 6) ? "recovery_code" : "totp";
  let verified = false;
  let usedStep: number | null = null;
  let recoveryCodeId: string | null = null;

  try {
    if (purpose === "totp") {
      if (!/^\d{6}$/.test(rawCode)) throw new Error("totp_format");
      const secret = await decryptSecret(c.env, row.mfa_secret);
      const result = await verifyTotpCode(secret, rawCode);
      if (result.ok && result.step !== null) {
        const res = await c.env.DB.prepare(
          `UPDATE users SET mfa_last_used_step = ?
           WHERE id = ? AND (mfa_last_used_step IS NULL OR mfa_last_used_step < ?)`,
        )
          .bind(result.step, row.id, result.step)
          .run();
        if (Number((res as any)?.meta?.changes ?? 0) === 1) {
          verified = true;
          usedStep = result.step;
        }
      }
    } else {
      const code = rawRecovery || rawCode;
      recoveryCodeId = await verifyRecoveryCodeForUser(c.env.DB, row.id, code, clientIp(c));
      verified = Boolean(recoveryCodeId);
    }
  } catch {
    verified = false;
  }

  if (!verified) {
    await c.env.DB.prepare(`UPDATE mfa_challenges SET attempts = attempts + 1 WHERE id = ? AND consumed_at IS NULL`)
      .bind(row.challenge_id)
      .run();
    const attempt = await registerFailedAttempt(c.env.DB, row, now);
    await audit(c.env.DB, row.id, "auth.mfa_failed", "users", row.id, {
      metadata: { method: purpose, attempts: attempt.fails, locked: Boolean(attempt.lockUntil) },
    });
    throw new ApiError(401, "Codigo invalido");
  }

  const consume = await c.env.DB.prepare(
    `UPDATE mfa_challenges SET consumed_at = ?
     WHERE id = ? AND consumed_at IS NULL AND attempts < max_attempts`,
  )
    .bind(nowValue, row.challenge_id)
    .run();
  if (Number((consume as any)?.meta?.changes ?? 0) !== 1) {
    await audit(c.env.DB, row.id, "auth.mfa_failed", "users", row.id, {
      metadata: { method: purpose, reason: "challenge_already_consumed" },
    });
    throw new ApiError(401, "Desafio MFA invalido o expirado");
  }

  await c.env.DB.prepare(
    `UPDATE users SET failed_login_count = 0, locked_until = NULL, last_login_at = ?, updated_at = ? WHERE id = ?`,
  )
    .bind(nowValue, nowValue, row.id)
    .run();
  await createSession(c, c.env.DB, row.id, { mfaVerified: true });
  await audit(c.env.DB, row.id, "auth.login", "users", row.id, {
    metadata: { mfa: purpose, totp_step: usedStep ?? undefined },
  });
  if (purpose === "recovery_code") {
    await audit(c.env.DB, row.id, "auth.recovery_code_used", "users", row.id, {
      metadata: { recovery_code_id: recoveryCodeId },
    });
    await notifySecurity(
      c.env.DB,
      "Codigo de recuperacion utilizado",
      "Se utilizo un codigo de recuperacion de un solo uso para iniciar sesion en una cuenta administrativa.",
      row.id,
    );
  }
  return c.json({
    ok: true,
    user: serializeAuthUser(row),
    permissions: [...permissions],
    mfa_enrollment_required: false,
  });
});

authRoutes.post("/change-password", requireAuth, async (c) => {
  const body = await readJsonBody(c.req.raw);
  const currentPassword = String(body.current_password ?? "");
  const newPassword = String(body.new_password ?? "");
  if (!currentPassword) throw new ApiError(400, "La contrasena actual es obligatoria");
  if (newPassword.length < 8) throw new ApiError(400, "La contrasena nueva debe tener al menos 8 caracteres");
  if (newPassword === currentPassword) throw new ApiError(400, "La contrasena nueva debe ser distinta de la actual");
  const user = c.get("user");
  const row = await c.env.DB.prepare(
    `SELECT password_hash, password_salt, password_iterations FROM users WHERE id = ? AND deleted_at IS NULL`,
  )
    .bind(user.id)
    .first<any>();
  if (!row || !row.password_hash || !row.password_salt) throw new ApiError(400, "No se pudo verificar la contrasena actual");
  const ok = await verifyPassword(currentPassword, row.password_salt, row.password_hash, row.password_iterations ?? PASSWORD_ITERATIONS);
  if (!ok) throw new ApiError(400, "La contrasena actual es incorrecta");
  const pw = await hashPassword(newPassword);
  const now = nowIso();
  await c.env.DB.prepare(
    `UPDATE users
     SET password_hash = ?, password_salt = ?, password_iterations = ?, must_change_password = 0,
         failed_login_count = 0, locked_until = NULL, password_changed_at = ?, updated_at = ?
     WHERE id = ?`,
  )
    .bind(pw.hash, pw.salt, pw.iterations, now, now, user.id)
    .run();
  const revoked = await revokeUserSessions(c.env.DB, user.id, {
    reason: "password_changed",
    byUserId: user.id,
    exceptSessionId: c.get("session_id"),
    now,
  });
  await audit(c.env.DB, user.id, "auth.change_password", "users", user.id, {
    metadata: { other_sessions_revoked: revoked },
  });
  return c.json({ ok: true, must_change_password: false });
});

authRoutes.post("/logout", async (c) => {
  const token = getCookie(c, SESSION_COOKIE);
  if (token) {
    const tokenHash = await sha256Hex(token);
    const session = await c.env.DB.prepare(`SELECT id, user_id FROM sessions WHERE token_hash = ? LIMIT 1`)
      .bind(tokenHash)
      .first<any>();
    if (session) {
      await c.env.DB.prepare(
        `UPDATE sessions SET revoked_at = ?, revoke_reason = 'logout' WHERE id = ? AND revoked_at IS NULL`,
      )
        .bind(nowIso(), session.id)
        .run();
      await audit(c.env.DB, session.user_id, "auth.logout", "sessions", session.id, {});
    }
  }
  clearSessionCookie(c);
  return c.json({ ok: true });
});

authRoutes.get("/me", requireAuth, async (c) => {
  const user = c.get("user");
  const permissions = c.get("permissions") ?? new Set<string>();
  return c.json({
    user,
    permissions: [...permissions],
    mfa_enrollment_required: isPrivilegedRole(user.role_code, permissions) && !user.mfa_enabled,
  });
});

authRoutes.get("/sessions", requireAuth, async (c) => {
  const user = c.get("user");
  const currentSessionId = c.get("session_id");
  const now = nowIso();
  const rows = await c.env.DB.prepare(
    `SELECT id, created_at, last_seen_at, expires_at, user_agent, mfa_verified
     FROM sessions
     WHERE user_id = ? AND revoked_at IS NULL AND expires_at > ?
     ORDER BY COALESCE(last_seen_at, created_at) DESC LIMIT 50`,
  )
    .bind(user.id, now)
    .all<any>();
  return c.json({
    sessions: (rows.results ?? []).map((s: any) => ({
      id: s.id,
      created_at: s.created_at,
      last_seen_at: s.last_seen_at,
      expires_at: s.expires_at,
      user_agent: s.user_agent ?? null,
      mfa_verified: Number(s.mfa_verified ?? 0) === 1,
      current: s.id === currentSessionId,
    })),
  });
});

authRoutes.post("/sessions/revoke-others", requireAuth, async (c) => {
  const user = c.get("user");
  const revoked = await revokeUserSessions(c.env.DB, user.id, {
    reason: "user_revoked_others",
    byUserId: user.id,
    exceptSessionId: c.get("session_id"),
  });
  await audit(c.env.DB, user.id, "auth.sessions_revoke_others", "users", user.id, {
    metadata: { revoked },
  });
  return c.json({ ok: true, revoked });
});

authRoutes.post("/sessions/:id/revoke", requireAuth, async (c) => {
  const user = c.get("user");
  const sessionId = String(c.req.param("id") ?? "");
  if (!sessionId) throw new ApiError(400, "Sesion invalida");
  const row = await c.env.DB.prepare(`SELECT id, user_id, revoked_at FROM sessions WHERE id = ? AND user_id = ? LIMIT 1`)
    .bind(sessionId, user.id)
    .first<any>();
  if (!row) throw new ApiError(404, "Sesion no encontrada");
  let revoked = 0;
  if (!row.revoked_at) {
    const res = await c.env.DB.prepare(
      `UPDATE sessions SET revoked_at = ?, revoked_by_user_id = ?, revoke_reason = 'user_revoked'
       WHERE id = ? AND revoked_at IS NULL`,
    )
      .bind(nowIso(), user.id, sessionId)
      .run();
    revoked = Number((res as any)?.meta?.changes ?? 0);
  }
  if (sessionId === c.get("session_id")) clearSessionCookie(c);
  await audit(c.env.DB, user.id, "auth.session_revoke", "sessions", sessionId, {
    metadata: { current: sessionId === c.get("session_id"), revoked },
  });
  return c.json({ ok: true, revoked });
});

authRoutes.post("/mfa/setup", requireAuth, async (c) => {
  const user = c.get("user");
  const row = await c.env.DB.prepare(`SELECT mfa_enabled, email, phone FROM users WHERE id = ? AND deleted_at IS NULL`)
    .bind(user.id)
    .first<any>();
  if (!row) throw new ApiError(404, "Usuario no encontrado");
  if (Number(row.mfa_enabled ?? 0) === 1) throw new ApiError(409, "MFA ya esta activado");
  const secret = generateTotpSecret();
  const encrypted = await encryptSecret(c.env, secret);
  const now = nowIso();
  await c.env.DB.prepare(
    `UPDATE users SET mfa_pending_secret = ?, mfa_pending_created_at = ?, updated_at = ? WHERE id = ?`,
  )
    .bind(encrypted, now, now, user.id)
    .run();
  await audit(c.env.DB, user.id, "auth.mfa_setup_started", "users", user.id, {});
  const account = row.email || row.phone;
  const label = encodeURIComponent(`${MFA_ISSUER}:${account}`);
  const otpauth = `otpauth://totp/${label}?secret=${secret}&issuer=${encodeURIComponent(MFA_ISSUER)}&algorithm=SHA1&digits=${TOTP_DIGITS}&period=${TOTP_PERIOD_SECONDS}`;
  return c.json({
    ok: true,
    secret,
    otpauth_url: otpauth,
    issuer: MFA_ISSUER,
    account,
    digits: TOTP_DIGITS,
    period: TOTP_PERIOD_SECONDS,
  });
});

authRoutes.post("/mfa/enable", requireAuth, async (c) => {
  const user = c.get("user");
  const body = await readJsonBody(c.req.raw);
  const code = String(body.code ?? "").trim();
  const row = await c.env.DB.prepare(
    `SELECT mfa_enabled, mfa_pending_secret, mfa_pending_created_at FROM users WHERE id = ? AND deleted_at IS NULL`,
  )
    .bind(user.id)
    .first<any>();
  if (!row) throw new ApiError(404, "Usuario no encontrado");
  if (Number(row.mfa_enabled ?? 0) === 1) throw new ApiError(409, "MFA ya esta activado");
  if (!row.mfa_pending_secret || !row.mfa_pending_created_at) {
    throw new ApiError(400, "Solicite una nueva configuracion MFA");
  }
  const pendingAge = Date.now() - new Date(row.mfa_pending_created_at).getTime();
  if (pendingAge > MFA_PENDING_TTL_MINUTES * 60000) {
    throw new ApiError(400, "La configuracion MFA expiro; solicite una nueva");
  }
  const secret = await decryptSecret(c.env, row.mfa_pending_secret);
  const result = await verifyTotpCode(secret, code);
  if (!result.ok || result.step === null) {
    await audit(c.env.DB, user.id, "auth.mfa_enable_failed", "users", user.id, {});
    throw new ApiError(400, "Codigo MFA invalido");
  }
  const now = nowIso();
  const update = await c.env.DB.prepare(
    `UPDATE users
     SET mfa_enabled = 1, mfa_secret = mfa_pending_secret, mfa_enrolled_at = ?, mfa_last_used_step = ?,
         mfa_pending_secret = NULL, mfa_pending_created_at = NULL, updated_at = ?
     WHERE id = ? AND mfa_enabled = 0 AND mfa_pending_secret IS NOT NULL`,
  )
    .bind(now, result.step, now, user.id)
    .run();
  if (Number((update as any)?.meta?.changes ?? 0) !== 1) {
    throw new ApiError(409, "No se pudo activar MFA; intente nuevamente");
  }
  const recoveryCodes = await issueRecoveryCodes(c.env.DB, user.id);
  await c.env.DB.prepare(`UPDATE sessions SET mfa_verified = 1 WHERE id = ?`).bind(c.get("session_id")).run();
  await audit(c.env.DB, user.id, "auth.mfa_enabled", "users", user.id, {
    metadata: { recovery_codes_issued: recoveryCodes.length },
  });
  return c.json({
    ok: true,
    mfa_enabled: true,
    recovery_codes: recoveryCodes,
    recovery_codes_count: recoveryCodes.length,
    warning: "Guarde estos codigos en un lugar seguro. Cada codigo es de un solo uso y no se volvera a mostrar.",
  });
});

authRoutes.post("/mfa/recovery-codes/regenerate", requireAuth, async (c) => {
  const user = c.get("user");
  const body = await readJsonBody(c.req.raw);
  const currentPassword = String(body.current_password ?? "");
  const code = String(body.code ?? "").trim();
  if (!currentPassword || !code) throw new ApiError(400, "Contrasena actual y codigo MFA requeridos");
  const row = await c.env.DB.prepare(
    `SELECT password_hash, password_salt, password_iterations, mfa_enabled, mfa_secret, mfa_last_used_step
     FROM users WHERE id = ? AND deleted_at IS NULL`,
  )
    .bind(user.id)
    .first<any>();
  if (!row || !row.password_hash || !row.password_salt) throw new ApiError(400, "No se pudo verificar la contrasena actual");
  const passwordOk = await verifyPassword(currentPassword, row.password_salt, row.password_hash, row.password_iterations ?? PASSWORD_ITERATIONS);
  if (!passwordOk) throw new ApiError(400, "La contrasena actual es incorrecta");
  if (Number(row.mfa_enabled ?? 0) !== 1 || !row.mfa_secret) throw new ApiError(400, "MFA no esta activo");
  const secret = await decryptSecret(c.env, row.mfa_secret);
  const result = await verifyTotpCode(secret, code);
  if (!result.ok || result.step === null) throw new ApiError(400, "Codigo MFA invalido");
  const update = await c.env.DB.prepare(
    `UPDATE users SET mfa_last_used_step = ? WHERE id = ? AND (mfa_last_used_step IS NULL OR mfa_last_used_step < ?)`,
  )
    .bind(result.step, user.id, result.step)
    .run();
  if (Number((update as any)?.meta?.changes ?? 0) !== 1) throw new ApiError(400, "Codigo MFA ya utilizado");
  const codes = await issueRecoveryCodes(c.env.DB, user.id);
  await audit(c.env.DB, user.id, "auth.recovery_codes_regenerated", "users", user.id, {
    metadata: { recovery_codes_issued: codes.length },
  });
  return c.json({
    ok: true,
    recovery_codes: codes,
    recovery_codes_count: codes.length,
    warning: "Los codigos anteriores quedaron invalidados. Guarde estos codigos en un lugar seguro.",
  });
});

authRoutes.post("/mfa/reset", requireAuth, async (c) => {
  const user = c.get("user");
  const body = await readJsonBody(c.req.raw);
  const currentPassword = String(body.current_password ?? "");
  const recoveryCode = String(body.recovery_code ?? "");
  if (!currentPassword || !recoveryCode) throw new ApiError(400, "Contrasena actual y codigo de recuperacion requeridos");
  const row = await c.env.DB.prepare(
    `SELECT password_hash, password_salt, password_iterations, mfa_enabled FROM users WHERE id = ? AND deleted_at IS NULL`,
  )
    .bind(user.id)
    .first<any>();
  if (!row || !row.password_hash || !row.password_salt) throw new ApiError(400, "No se pudo verificar la contrasena actual");
  const passwordOk = await verifyPassword(currentPassword, row.password_salt, row.password_hash, row.password_iterations ?? PASSWORD_ITERATIONS);
  if (!passwordOk) throw new ApiError(400, "La contrasena actual es incorrecta");
  if (Number(row.mfa_enabled ?? 0) !== 1) throw new ApiError(400, "MFA no esta activo");
  const codeId = await verifyRecoveryCodeForUser(c.env.DB, user.id, recoveryCode, clientIp(c));
  if (!codeId) throw new ApiError(400, "Codigo de recuperacion invalido o ya utilizado");
  const now = nowIso();
  await c.env.DB.prepare(
    `UPDATE users
     SET mfa_enabled = 0, mfa_secret = NULL, mfa_enrolled_at = NULL, mfa_last_used_step = NULL,
         mfa_pending_secret = NULL, mfa_pending_created_at = NULL, updated_at = ?
     WHERE id = ?`,
  )
    .bind(now, user.id)
    .run();
  await c.env.DB.prepare(
    `UPDATE user_recovery_codes SET revoked_at = ? WHERE user_id = ? AND used_at IS NULL AND revoked_at IS NULL`,
  )
    .bind(now, user.id)
    .run();
  const revoked = await revokeUserSessions(c.env.DB, user.id, {
    reason: "mfa_self_reset",
    byUserId: user.id,
    exceptSessionId: c.get("session_id"),
    now,
  });
  await c.env.DB.prepare(`UPDATE sessions SET mfa_verified = 0 WHERE id = ?`).bind(c.get("session_id")).run();
  await audit(c.env.DB, user.id, "auth.mfa_reset", "users", user.id, {
    metadata: { method: "recovery_code", other_sessions_revoked: revoked, recovery_code_id: codeId },
  });
  await notifySecurity(
    c.env.DB,
    "MFA restablecido",
    "Se restablecio la autenticacion multifactor de una cuenta administrativa mediante codigo de recuperacion.",
    user.id,
  );
  return c.json({ ok: true, mfa_enrollment_required: true });
});

authRoutes.post("/recover/password", async (c) => {
  const body = await readJsonBody(c.req.raw);
  const identifier = String(body.identifier ?? "").trim();
  const recoveryCode = String(body.recovery_code ?? "");
  const newPassword = String(body.new_password ?? "");
  if (!identifier || !recoveryCode || newPassword.length < 8) {
    throw new ApiError(400, "Identificador, codigo de recuperacion y contrasena nueva (minimo 8) requeridos");
  }
  const user = await findUserByIdentifier(c.env.DB, identifier);
  if (!user || !user.password_hash || !user.password_salt) {
    await burnPasswordTime(newPassword);
    throw new ApiError(401, "Recuperacion invalida");
  }
  const now = new Date();
  if (user.locked_until && new Date(user.locked_until).getTime() > now.getTime()) {
    throw new ApiError(429, "Cuenta bloqueada temporalmente por intentos fallidos");
  }
  if (user.status !== "active" || !user.role_id) throw new ApiError(401, "Recuperacion invalida");
  const currentOk = await verifyPassword(newPassword, user.password_salt, user.password_hash, user.password_iterations ?? PASSWORD_ITERATIONS);
  if (currentOk) throw new ApiError(400, "La contrasena nueva debe ser distinta de la actual");
  const codeId = await verifyRecoveryCodeForUser(c.env.DB, user.id, recoveryCode, clientIp(c));
  if (!codeId) {
    const attempt = await registerFailedAttempt(c.env.DB, user, now);
    await audit(c.env.DB, user.id, "auth.recovery_failed", "users", user.id, {
      metadata: { method: "password", fails: attempt.fails, locked: Boolean(attempt.lockUntil) },
    });
    throw new ApiError(401, "Recuperacion invalida");
  }
  const pw = await hashPassword(newPassword);
  const nowValue = now.toISOString();
  await c.env.DB.prepare(
    `UPDATE users
     SET password_hash = ?, password_salt = ?, password_iterations = ?, must_change_password = 0,
         failed_login_count = 0, locked_until = NULL, password_changed_at = ?, updated_at = ?
     WHERE id = ?`,
  )
    .bind(pw.hash, pw.salt, pw.iterations, nowValue, nowValue, user.id)
    .run();
  const revoked = await revokeUserSessions(c.env.DB, user.id, {
    reason: "recovery_password",
    byUserId: null,
    now: nowValue,
  });
  await audit(c.env.DB, user.id, "auth.recovery_password", "users", user.id, {
    metadata: { other_sessions_revoked: revoked, recovery_code_id: codeId },
  });
  await notifySecurity(
    c.env.DB,
    "Contrasena restablecida por recuperacion",
    "Se restablecio la contrasena de una cuenta administrativa mediante un codigo de recuperacion.",
    user.id,
  );
  return c.json({
    ok: true,
    message: "Contrasena actualizada. Inicie sesion con su nueva contrasena y su segundo factor.",
  });
});

authRoutes.post("/recover/mfa", async (c) => {
  const body = await readJsonBody(c.req.raw);
  const identifier = String(body.identifier ?? "").trim();
  const recoveryCode = String(body.recovery_code ?? "");
  const currentPassword = String(body.current_password ?? "");
  if (!identifier || !recoveryCode || !currentPassword) {
    throw new ApiError(400, "Identificador, codigo de recuperacion y contrasena actual requeridos");
  }
  const user = await findUserByIdentifier(c.env.DB, identifier);
  if (!user || !user.password_hash || !user.password_salt) {
    await burnPasswordTime(currentPassword);
    throw new ApiError(401, "Recuperacion invalida");
  }
  const now = new Date();
  if (user.locked_until && new Date(user.locked_until).getTime() > now.getTime()) {
    throw new ApiError(429, "Cuenta bloqueada temporalmente por intentos fallidos");
  }
  if (user.status !== "active" || !user.role_id) throw new ApiError(401, "Recuperacion invalida");
  const passwordOk = await verifyPassword(currentPassword, user.password_salt, user.password_hash, user.password_iterations ?? PASSWORD_ITERATIONS);
  const codeId = passwordOk
    ? await verifyRecoveryCodeForUser(c.env.DB, user.id, recoveryCode, clientIp(c))
    : null;
  if (!passwordOk || !codeId) {
    const attempt = await registerFailedAttempt(c.env.DB, user, now);
    await audit(c.env.DB, user.id, "auth.recovery_failed", "users", user.id, {
      metadata: { method: "mfa", fails: attempt.fails, locked: Boolean(attempt.lockUntil) },
    });
    throw new ApiError(401, "Recuperacion invalida");
  }
  const nowValue = now.toISOString();
  await c.env.DB.prepare(
    `UPDATE users
     SET mfa_enabled = 0, mfa_secret = NULL, mfa_enrolled_at = NULL, mfa_last_used_step = NULL,
         mfa_pending_secret = NULL, mfa_pending_created_at = NULL,
         failed_login_count = 0, locked_until = NULL, updated_at = ?
     WHERE id = ?`,
  )
    .bind(nowValue, user.id)
    .run();
  await c.env.DB.prepare(
    `UPDATE user_recovery_codes SET revoked_at = ? WHERE user_id = ? AND used_at IS NULL AND revoked_at IS NULL`,
  )
    .bind(nowValue, user.id)
    .run();
  const revoked = await revokeUserSessions(c.env.DB, user.id, {
    reason: "recovery_mfa",
    byUserId: null,
    now: nowValue,
  });
  await audit(c.env.DB, user.id, "auth.recovery_mfa", "users", user.id, {
    metadata: { sessions_revoked: revoked, recovery_code_id: codeId },
  });
  await notifySecurity(
    c.env.DB,
    "MFA restablecido por recuperacion",
    "Se restablecio la autenticacion multifactor de una cuenta administrativa mediante codigo de recuperacion y contrasena.",
    user.id,
  );
  return c.json({
    ok: true,
    message: "MFA restablecido. Inicie sesion y configure un nuevo autenticador.",
  });
});

// --- Users management ---

export const userRoutes = new Hono<AppEnv>();
userRoutes.use("*", requireAuth, requirePerm("users.manage"));

async function loadTargetUser(db: D1Database, id: string): Promise<any | null> {
  return db
    .prepare(
      `SELECT u.id, u.first_name, u.last_name, u.phone, u.email, u.status, u.must_change_password,
              u.mfa_enabled, u.failed_login_count, u.locked_until, u.deleted_at,
              r.id AS role_id, r.code AS role_code, r.name AS role_name
       FROM users u
       LEFT JOIN user_roles ur ON ur.user_id = u.id AND ur.is_active = 1
       LEFT JOIN roles r ON r.id = ur.role_id
       WHERE u.id = ?
       LIMIT 1`,
    )
    .bind(id)
    .first<any>();
}

const ROLE_MANAGEMENT_RANK: Record<string, number> = {
  sales_staff: 1,
  admin_general: 2,
  superadmin: 3,
  owner: 4,
};

// Jerarquia minima de gestion (no es una matriz comercial nueva): owner
// administra todas las cuentas; superadmin administra solo cuentas
// operativas (admin_general, sales_staff). Impide que superadmin cree,
// modifique o eleve cuentas de su mismo nivel o del propietario.
function assertCanManageTarget(actor: AuthUser, targetRoleCode: string | null | undefined) {
  if (actor.role_code === "owner") return;
  const targetRank = ROLE_MANAGEMENT_RANK[String(targetRoleCode ?? "")] ?? 99;
  const actorRank = ROLE_MANAGEMENT_RANK[String(actor.role_code ?? "")] ?? 0;
  if (actor.role_code !== "superadmin" || targetRank >= actorRank) {
    throw new ApiError(403, "No tiene autorizacion para administrar cuentas de ese rol");
  }
}

function assertCanAssignRole(actor: AuthUser, roleCode: string) {
  if (actor.role_code === "owner") return;
  const targetRank = ROLE_MANAGEMENT_RANK[String(roleCode ?? "")] ?? 99;
  const actorRank = ROLE_MANAGEMENT_RANK[String(actor.role_code ?? "")] ?? 0;
  if (actor.role_code !== "superadmin" || targetRank >= actorRank) {
    throw new ApiError(403, "No tiene autorizacion para asignar ese rol");
  }
}

async function countOtherActiveOwners(db: D1Database, excludeUserId: string): Promise<number> {
  const row = await db
    .prepare(
      `SELECT count(*) AS n
       FROM users u
       JOIN user_roles ur ON ur.user_id = u.id AND ur.is_active = 1
       JOIN roles r ON r.id = ur.role_id AND r.code = 'owner'
       WHERE u.id <> ? AND u.deleted_at IS NULL AND u.status = 'active'`,
    )
    .bind(excludeUserId)
    .first<any>();
  return Number(row?.n ?? 0);
}

userRoutes.get("/", async (c) => {
  const rows = await c.env.DB.prepare(
    `SELECT u.id, u.first_name, u.last_name, u.phone, u.email, u.status, u.must_change_password,
            u.mfa_enabled, u.mfa_enrolled_at, u.locked_until, u.failed_login_count,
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
  const actor = c.get("user");
  const first_name = requireText(body.first_name, "first_name", 80);
  const last_name = requireText(body.last_name, "last_name", 80);
  const phoneRaw = requireText(body.phone, "phone", 40);
  const phoneNormalized = normalizeDigits(phoneRaw);
  if (phoneNormalized.length < 6) throw new ApiError(400, "phone invalido");
  const role = await getRoleByIdOrCode(c.env.DB, String(body.role_code ?? "sales_staff"));
  if (!role) throw new ApiError(400, "Rol invalido");
  assertCanAssignRole(actor, role.code);
  const status = String(body.status ?? "active");
  if (!["active", "inactive", "blocked", "pending"].includes(status)) throw new ApiError(400, "Estado invalido");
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
    .bind(userId, first_name, last_name, phoneRaw, phoneNormalized, emailStored, emailNorm, status, pw.hash, pw.salt, pw.iterations, now, now)
    .run();
  await c.env.DB.prepare(
    `INSERT INTO user_roles (id, user_id, role_id, assigned_at, assigned_by_user_id, is_active) VALUES (?, ?, ?, ?, ?, 1)`,
  )
    .bind(newId("uro"), userId, role.id, now, actor.id)
    .run();
  await audit(c.env.DB, actor.id, "user.create", "users", userId, {
    after: { id: userId, role_code: role.code, status, mfa_required: isPrivilegedRole(role.code) },
  });
  return c.json({ ok: true, id: userId }, 201);
});

userRoutes.patch("/:id", async (c) => {
  const id = c.req.param("id");
  const existing = await loadTargetUser(c.env.DB, id);
  if (!existing || existing.deleted_at) throw new ApiError(404, "Usuario no encontrado");
  const actor = c.get("user");
  assertCanManageTarget(actor, existing.role_code);
  const body = await readJsonBody(c.req.raw);
  const before: any = { status: existing.status, role_code: existing.role_code, mfa_enabled: Number(existing.mfa_enabled ?? 0) === 1 };
  const updates: string[] = [];
  const params: any[] = [];
  const auditAfter: Record<string, unknown> = {};
  const now = nowIso();
  let revokeSessionsReason: string | null = null;

  if (body.first_name !== undefined) {
    updates.push("first_name = ?");
    params.push(requireText(body.first_name, "first_name", 80));
    auditAfter.first_name_changed = true;
  }
  if (body.last_name !== undefined) {
    updates.push("last_name = ?");
    params.push(requireText(body.last_name, "last_name", 80));
    auditAfter.last_name_changed = true;
  }
  if (body.phone !== undefined) {
    const phoneRaw = requireText(body.phone, "phone", 40);
    const phoneNormalized = normalizeDigits(phoneRaw);
    if (phoneNormalized.length < 6) throw new ApiError(400, "phone invalido");
    const dup = await c.env.DB.prepare(`SELECT id FROM users WHERE phone_normalized = ? AND id <> ?`).bind(phoneNormalized, id).first();
    if (dup) throw new ApiError(409, "Telefono ya registrado");
    updates.push("phone = ?", "phone_normalized = ?");
    params.push(phoneRaw, phoneNormalized);
    auditAfter.phone_changed = true;
  }
  if (body.email !== undefined) {
    const emailNorm = normalizeEmail(body.email);
    if (emailNorm) {
      const dup = await c.env.DB.prepare(`SELECT id FROM users WHERE email_normalized = ? AND id <> ?`).bind(emailNorm, id).first();
      if (dup) throw new ApiError(409, "Email ya registrado");
    }
    updates.push("email = ?", "email_normalized = ?");
    params.push(body.email ? String(body.email).trim() : null, emailNorm);
    auditAfter.email_changed = true;
  }
  if (body.status !== undefined) {
    if (!["active", "inactive", "blocked", "pending"].includes(body.status)) throw new ApiError(400, "Estado invalido");
    if (id === actor.id && body.status !== "active") throw new ApiError(400, "No puede desactivar su propia cuenta");
    if (existing.role_code === "owner" && body.status !== "active") {
      const others = await countOtherActiveOwners(c.env.DB, id);
      if (others === 0) throw new ApiError(400, "Debe existir al menos un propietario activo");
    }
    updates.push("status = ?");
    params.push(body.status);
    auditAfter.status = body.status;
    if (body.status !== "active") revokeSessionsReason = "user_disabled";
  }
  if (body.password !== undefined) {
    if (id === actor.id) throw new ApiError(400, "Para su propia cuenta utilice el cambio de contrasena");
    const password = String(body.password ?? "");
    if (password.length < 8) throw new ApiError(400, "La contrasena debe tener al menos 8 caracteres");
    const pw = await hashPassword(password);
    updates.push("password_hash = ?", "password_salt = ?", "password_iterations = ?", "must_change_password = 1", "failed_login_count = 0", "locked_until = NULL", "password_changed_at = ?");
    params.push(pw.hash, pw.salt, pw.iterations, now);
    auditAfter.password_reset = true;
    revokeSessionsReason = "admin_password_reset";
  }
  if (body.role_code !== undefined) {
    const role = await getRoleByIdOrCode(c.env.DB, String(body.role_code));
    if (!role) throw new ApiError(400, "Rol invalido");
    if (role.code !== existing.role_code) {
      if (id === actor.id) throw new ApiError(403, "No puede cambiar su propio rol");
      assertCanAssignRole(actor, role.code);
      if (existing.role_code === "owner" && role.code !== "owner") {
        const others = await countOtherActiveOwners(c.env.DB, id);
        if (others === 0) throw new ApiError(400, "Debe existir al menos un propietario activo");
      }
      await c.env.DB.batch([
        c.env.DB.prepare(`UPDATE user_roles SET is_active = 0, revoked_at = ? WHERE user_id = ? AND is_active = 1`).bind(now, id),
        c.env.DB.prepare(`INSERT INTO user_roles (id, user_id, role_id, assigned_at, assigned_by_user_id, is_active) VALUES (?, ?, ?, ?, ?, 1)`).bind(newId("uro"), id, role.id, now, actor.id),
      ]);
      auditAfter.role_code = role.code;
    }
  }
  if (updates.length > 0) {
    updates.push("updated_at = ?");
    params.push(now, id);
    await c.env.DB.prepare(`UPDATE users SET ${updates.join(", ")} WHERE id = ?`).bind(...params).run();
  }
  let revoked = 0;
  if (revokeSessionsReason) {
    revoked = await revokeUserSessions(c.env.DB, id, {
      reason: revokeSessionsReason,
      byUserId: actor.id,
      now,
    });
  }
  await audit(c.env.DB, actor.id, "user.update", "users", id, {
    before,
    after: { ...auditAfter, sessions_revoked: revoked },
  });
  return c.json({ ok: true });
});

userRoutes.post("/:id/unlock", async (c) => {
  const id = c.req.param("id");
  const target = await loadTargetUser(c.env.DB, id);
  if (!target || target.deleted_at) throw new ApiError(404, "Usuario no encontrado");
  const actor = c.get("user");
  assertCanManageTarget(actor, target.role_code);
  const now = nowIso();
  await c.env.DB.prepare(
    `UPDATE users SET failed_login_count = 0, locked_until = NULL, updated_at = ? WHERE id = ?`,
  )
    .bind(now, id)
    .run();
  await audit(c.env.DB, actor.id, "user.unlock", "users", id, {
    before: { locked_until: target.locked_until ?? null },
    after: { locked_until: null },
  });
  return c.json({ ok: true });
});

userRoutes.get("/:id/sessions", async (c) => {
  const id = c.req.param("id");
  const target = await loadTargetUser(c.env.DB, id);
  if (!target || target.deleted_at) throw new ApiError(404, "Usuario no encontrado");
  assertCanManageTarget(c.get("user"), target.role_code);
  const now = nowIso();
  const rows = await c.env.DB.prepare(
    `SELECT id, created_at, last_seen_at, expires_at, user_agent, mfa_verified
     FROM sessions WHERE user_id = ? AND revoked_at IS NULL AND expires_at > ?
     ORDER BY COALESCE(last_seen_at, created_at) DESC LIMIT 50`,
  )
    .bind(id, now)
    .all();
  return c.json({
    sessions: (rows.results ?? []).map((s: any) => ({
      ...s,
      mfa_verified: Number(s.mfa_verified ?? 0) === 1,
    })),
  });
});

userRoutes.post("/:id/sessions/revoke", async (c) => {
  const id = c.req.param("id");
  const target = await loadTargetUser(c.env.DB, id);
  if (!target || target.deleted_at) throw new ApiError(404, "Usuario no encontrado");
  const actor = c.get("user");
  assertCanManageTarget(actor, target.role_code);
  const revoked = await revokeUserSessions(c.env.DB, id, {
    reason: "admin_revoked_sessions",
    byUserId: actor.id,
  });
  await audit(c.env.DB, actor.id, "user.sessions_revoke", "users", id, { metadata: { revoked } });
  return c.json({ ok: true, revoked });
});

userRoutes.post("/:id/mfa/reset", async (c) => {
  const id = c.req.param("id");
  const actor = c.get("user");
  if (actor.role_code !== "superadmin") {
    throw new ApiError(403, "Solo el superadministrador puede restablecer MFA de otros usuarios");
  }
  if (id === actor.id) {
    throw new ApiError(400, "Para su propia cuenta utilice la recuperacion con codigo de recuperacion");
  }
  const target = await loadTargetUser(c.env.DB, id);
  if (!target || target.deleted_at) throw new ApiError(404, "Usuario no encontrado");
  if (target.role_code === "owner" || target.role_code === "superadmin") {
    throw new ApiError(403, "El restablecimiento administrativo de MFA no aplica a cuentas propietarias o superadministradoras");
  }
  const body = await readJsonBody(c.req.raw);
  const reason = requireText(body.reason, "reason", 300);
  if (reason.length < 5) throw new ApiError(400, "Indique un motivo de recuperacion (minimo 5 caracteres)");
  const now = nowIso();
  await c.env.DB.prepare(
    `UPDATE users
     SET mfa_enabled = 0, mfa_secret = NULL, mfa_enrolled_at = NULL, mfa_last_used_step = NULL,
         mfa_pending_secret = NULL, mfa_pending_created_at = NULL,
         failed_login_count = 0, locked_until = NULL, updated_at = ?
     WHERE id = ?`,
  )
    .bind(now, id)
    .run();
  await c.env.DB.prepare(
    `UPDATE user_recovery_codes SET revoked_at = ? WHERE user_id = ? AND used_at IS NULL AND revoked_at IS NULL`,
  )
    .bind(now, id)
    .run();
  const revoked = await revokeUserSessions(c.env.DB, id, {
    reason: "admin_mfa_reset",
    byUserId: actor.id,
    now,
  });
  await audit(c.env.DB, actor.id, "user.mfa_reset", "users", id, {
    before: { mfa_enabled: Boolean(Number(target.mfa_enabled ?? 0)) },
    after: { mfa_enabled: false, sessions_revoked: revoked },
    metadata: { reason },
  });
  await notifySecurity(
    c.env.DB,
    "MFA restablecido por administracion",
    "El superadministrador restablecio la autenticacion multifactor de una cuenta. Se revocaron sus sesiones.",
    id,
  );
  return c.json({ ok: true, sessions_revoked: revoked });
});
