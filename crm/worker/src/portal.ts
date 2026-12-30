import { Hono } from "hono";
import { getCookie, setCookie, deleteCookie } from "hono/cookie";
import type { Context, Next } from "hono";
import {
  ApiError,
  AppEnv,
  audit,
  isDevelopment,
  newId,
  normalizeDigits,
  nowIso,
  pbkdf2Hex,
  randomHex,
  readJsonBody,
  sha256Hex,
  timingSafeEqual,
} from "./util";

const PORTAL_COOKIE = "mio_portal_session";
const OTP_TTL_MINUTES = 10;
const OTP_MAX_ATTEMPTS = 5;
const OTP_RATE_LIMIT_PER_HOUR = 5;
const OTP_IP_RATE_LIMIT_PER_HOUR = 30;
const OTP_ITERATIONS = 50000;
const PORTAL_SESSION_MINUTES = 30;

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

function setPortalCookie(c: Context, token: string) {
  setCookie(c, PORTAL_COOKIE, token, {
    httpOnly: true,
    sameSite: "Lax",
    path: "/",
    secure: isHttps(c),
    maxAge: PORTAL_SESSION_MINUTES * 60,
  });
}

function clearPortalCookie(c: Context) {
  deleteCookie(c, PORTAL_COOKIE, {
    httpOnly: true,
    sameSite: "Lax",
    path: "/",
    secure: isHttps(c),
  });
}

async function requirePortal(c: Context<AppEnv>, next: Next) {
  const token = getCookie(c, PORTAL_COOKIE);
  if (!token) throw new ApiError(401, "Sesion del portal no iniciada");
  const tokenHash = await sha256Hex(token);
  const now = nowIso();
  const row = await c.env.DB.prepare(
    `SELECT cs.id AS session_id, cs.expires_at, cs.revoked_at, cs.last_seen_at,
            c.id, c.ci, c.first_name, c.last_name, c.phone, c.email, c.status
     FROM customer_sessions cs JOIN customers c ON c.id = cs.customer_id
     WHERE cs.token_hash = ? LIMIT 1`,
  )
    .bind(tokenHash)
    .first<any>();
  if (!row || row.revoked_at || row.expires_at <= now || row.status !== "active") {
    throw new ApiError(401, "Sesion del portal invalida o expirada");
  }
  c.set("portal_customer", {
    id: row.id,
    ci: row.ci,
    first_name: row.first_name,
    last_name: row.last_name,
    phone: row.phone,
    email: row.email,
  });
  await c.env.DB.prepare(`UPDATE customer_sessions SET last_seen_at = ? WHERE id = ? AND revoked_at IS NULL`)
    .bind(now, row.session_id)
    .run();
  await next();
}

export const portalRoutes = new Hono<AppEnv>();

portalRoutes.post("/otp/request", async (c) => {
  const body = await readJsonBody(c.req.raw);
  const phone = normalizeDigits(body.phone);
  if (phone.length < 6) throw new ApiError(400, "Telefono invalido");
  const ip = clientIp(c);
  const now = new Date();
  const hourAgo = new Date(now.getTime() - 60 * 60 * 1000).toISOString();
  const dayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000).toISOString();

  // Limpieza oportunista de solicitudes antiguas para acotar la tabla.
  await c.env.DB.prepare(`DELETE FROM portal_otp_requests WHERE created_at < ?`).bind(dayAgo).run();

  // Limite uniforme por telefono e IP ANTES de consultar si el cliente existe,
  // para no filtrar existencia por diferencias de respuesta (anti-enumeracion).
  const phoneCount = await c.env.DB.prepare(
    `SELECT count(*) AS n FROM portal_otp_requests WHERE phone_normalized = ? AND created_at >= ?`,
  )
    .bind(phone, hourAgo)
    .first<any>();
  let ipCount = 0;
  if (ip) {
    const row = await c.env.DB.prepare(
      `SELECT count(*) AS n FROM portal_otp_requests WHERE ip = ? AND created_at >= ?`,
    )
      .bind(ip, hourAgo)
      .first<any>();
    ipCount = Number(row?.n ?? 0);
  }
  if (Number(phoneCount?.n ?? 0) >= OTP_RATE_LIMIT_PER_HOUR || ipCount >= OTP_IP_RATE_LIMIT_PER_HOUR) {
    throw new ApiError(429, "Demasiadas solicitudes de codigo. Intente mas tarde.");
  }
  await c.env.DB.prepare(
    `INSERT INTO portal_otp_requests (id, phone_normalized, ip, created_at) VALUES (?, ?, ?, ?)`,
  )
    .bind(newId("por"), phone, ip, now.toISOString())
    .run();

  const customer = await c.env.DB.prepare(
    `SELECT * FROM customers WHERE (phone_normalized = ? OR phone_secondary_normalized = ?) AND deleted_at IS NULL AND status = 'active' LIMIT 1`,
  )
    .bind(phone, phone)
    .first<any>();
  const genericMessage = "Si el telefono esta registrado, recibira un codigo.";
  const baseResponse = {
    ok: true,
    message: genericMessage,
    delivery: "pending_provider",
    expires_in_minutes: OTP_TTL_MINUTES,
  };
  // Respuesta base identica exista o no el cliente (anti-enumeracion).
  if (!customer) return c.json(baseResponse);

  const code = String(Math.floor(crypto.getRandomValues(new Uint32Array(1))[0] % 1000000)).padStart(6, "0");
  const salt = randomHex(16);
  const codeHash = await pbkdf2Hex(code, salt, OTP_ITERATIONS);
  const id = newId("otp");
  const expiresAt = new Date(now.getTime() + OTP_TTL_MINUTES * 60000).toISOString();
  // Solo el codigo mas reciente queda vigente; los anteriores se invalidan.
  await c.env.DB.prepare(
    `UPDATE customer_otp_challenges SET consumed_at = ? WHERE phone_normalized = ? AND consumed_at IS NULL`,
  )
    .bind(now.toISOString(), phone)
    .run();
  await c.env.DB.prepare(
    `INSERT INTO customer_otp_challenges (id, customer_id, phone_normalized, code_hash, salt, expires_at, max_attempts, created_at, request_ip)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  )
    .bind(id, customer.id, phone, codeHash, salt, expiresAt, OTP_MAX_ATTEMPTS, now.toISOString(), ip)
    .run();
  await audit(c.env.DB, null, "portal.otp_request", "customers", customer.id, { metadata: { phone_last4: phone.slice(-4) } });

  // Solo development expone el codigo local; test y production nunca.
  const dev = isDevelopment(c.env);
  return c.json({
    ...baseResponse,
    ...(dev ? { dev_code: code, dev_note: "Solo entorno local/dev; nunca en produccion." } : {}),
  });
});

portalRoutes.post("/otp/verify", async (c) => {
  const body = await readJsonBody(c.req.raw);
  const phone = normalizeDigits(body.phone);
  const code = String(body.code ?? "").trim();
  if (phone.length < 6 || !/^\d{6}$/.test(code)) throw new ApiError(400, "Telefono o codigo invalido");
  const challenge = await c.env.DB.prepare(
    `SELECT * FROM customer_otp_challenges WHERE phone_normalized = ? AND consumed_at IS NULL ORDER BY created_at DESC LIMIT 1`,
  )
    .bind(phone)
    .first<any>();
  if (!challenge) throw new ApiError(400, "Codigo invalido o expirado");
  if (challenge.expires_at <= nowIso()) throw new ApiError(400, "Codigo invalido o expirado");
  if (Number(challenge.attempts) >= Number(challenge.max_attempts)) throw new ApiError(429, "Codigo bloqueado por demasiados intentos");
  await c.env.DB.prepare(`UPDATE customer_otp_challenges SET attempts = attempts + 1 WHERE id = ?`).bind(challenge.id).run();
  const actual = await pbkdf2Hex(code, challenge.salt, OTP_ITERATIONS);
  if (!timingSafeEqual(actual, challenge.code_hash)) {
    await audit(c.env.DB, null, "portal.login_failed", "customers", challenge.customer_id, {
      metadata: { attempts: Number(challenge.attempts) + 1, phone_last4: phone.slice(-4) },
    });
    throw new ApiError(401, "Codigo invalido o expirado");
  }
  const customer = await c.env.DB.prepare(`SELECT * FROM customers WHERE id = ? AND deleted_at IS NULL AND status = 'active'`).bind(challenge.customer_id).first<any>();
  if (!customer) throw new ApiError(403, "Cliente no disponible");
  const consume = await c.env.DB.prepare(
    `UPDATE customer_otp_challenges SET consumed_at = ? WHERE id = ? AND consumed_at IS NULL AND attempts <= max_attempts`,
  )
    .bind(nowIso(), challenge.id)
    .run();
  if (Number((consume as any)?.meta?.changes ?? 0) !== 1) {
    throw new ApiError(400, "Codigo invalido o expirado");
  }
  const token = randomHex(32);
  const tokenHash = await sha256Hex(token);
  const now = new Date();
  const expiresAt = new Date(now.getTime() + PORTAL_SESSION_MINUTES * 60000).toISOString();
  await c.env.DB.prepare(
    `INSERT INTO customer_sessions (id, customer_id, token_hash, created_at, expires_at, last_seen_at, ip, user_agent)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
  )
    .bind(newId("cs"), customer.id, tokenHash, now.toISOString(), expiresAt, now.toISOString(), clientIp(c), c.req.header("user-agent") ?? null)
    .run();
  setPortalCookie(c, token);
  await audit(c.env.DB, null, "portal.login", "customers", customer.id);
  return c.json({ ok: true, customer: { id: customer.id, first_name: customer.first_name, last_name: customer.last_name, ci: customer.ci } });
});

portalRoutes.post("/logout", async (c) => {
  const token = getCookie(c, PORTAL_COOKIE);
  if (token) {
    const tokenHash = await sha256Hex(token);
    const session = await c.env.DB.prepare(`SELECT id, customer_id FROM customer_sessions WHERE token_hash = ? LIMIT 1`)
      .bind(tokenHash)
      .first<any>();
    if (session) {
      await c.env.DB.prepare(`UPDATE customer_sessions SET revoked_at = ? WHERE token_hash = ? AND revoked_at IS NULL`)
        .bind(nowIso(), tokenHash)
        .run();
      await audit(c.env.DB, null, "portal.logout", "customer_sessions", session.id, {
        metadata: { customer_id: session.customer_id },
      });
    }
  }
  clearPortalCookie(c);
  return c.json({ ok: true });
});

portalRoutes.get("/me", requirePortal, async (c) => {
  const customer = c.get("portal_customer")!;
  const orders = await c.env.DB.prepare(
    `SELECT id, order_number, status, subtotal_bob, discount_bob, total_bob, amount_paid_verified_bob, amount_pending_bob, created_at
     FROM orders WHERE customer_id = ? ORDER BY created_at DESC LIMIT 100`,
  )
    .bind(customer.id)
    .all<any>();
  const orderList = [];
  for (const o of orders.results ?? []) {
    const items = await c.env.DB.prepare(`SELECT product_name_snapshot, variant_label_snapshot, quantity, unit_price_bob, line_total_bob FROM order_items WHERE order_id = ?`)
      .bind(o.id)
      .all();
    orderList.push({ ...o, items: items.results ?? [] });
  }
  const member = await c.env.DB.prepare(`SELECT * FROM club_members WHERE customer_id = ?`).bind(customer.id).first<any>();
  let club: any = { member: null, tickets: [], rewards: [] };
  let familyShared: any[] = [];
  let familyOf: any[] = [];
  if (member) {
    const tickets = await c.env.DB.prepare(
      `SELECT id, status, earned_at, expires_at, redeemed_at, notes FROM club_tickets WHERE member_id = ? ORDER BY earned_at DESC LIMIT 100`,
    )
      .bind(member.id)
      .all();
    const rewards = await c.env.DB.prepare(
      `SELECT id, reward_type, description, value_bob, created_at FROM club_rewards WHERE member_id = ? ORDER BY created_at DESC LIMIT 100`,
    )
      .bind(member.id)
      .all();
    club = { member: { id: member.id, public_code: member.public_code, status: member.status, joined_at: member.joined_at }, tickets: tickets.results ?? [], rewards: rewards.results ?? [] };
    const links = await c.env.DB.prepare(
      `SELECT f.id, f.relation_label, f.share_balance, f.share_authorized_by_member,
              c.first_name, c.last_name, rm.id AS related_member_id, rm.public_code AS related_public_code
       FROM club_family_links f
       JOIN customers c ON c.id = f.related_customer_id
       LEFT JOIN club_members rm ON rm.customer_id = f.related_customer_id
       WHERE f.primary_member_id = ? AND f.share_authorized_by_member = 1 AND f.share_balance = 1`,
    )
      .bind(member.id)
      .all<any>();
    for (const l of links.results ?? []) {
      let balances = null;
      if (l.related_member_id) {
        const t = await c.env.DB.prepare(`SELECT count(*) AS n FROM club_tickets WHERE member_id = ? AND status = 'active'`).bind(l.related_member_id).first<any>();
        const r = await c.env.DB.prepare(`SELECT count(*) AS n FROM club_rewards WHERE member_id = ?`).bind(l.related_member_id).first<any>();
        balances = { active_tickets: Number(t?.n ?? 0), rewards_available: Number(r?.n ?? 0) };
      }
      familyShared.push({
        link_id: l.id, relation_label: l.relation_label, first_name: l.first_name, last_name: l.last_name,
        public_code: l.related_public_code ?? null, shared_balances: balances,
      });
    }
  }
  // Links where this customer is a related family member (authorized by primary member)
  const asRelated = await c.env.DB.prepare(
    `SELECT f.id, f.relation_label, f.share_balance, f.share_authorized_by_member,
            pm.public_code AS primary_public_code, pc.first_name AS primary_first_name, pc.last_name AS primary_last_name,
            pm.id AS primary_member_id
     FROM club_family_links f
     JOIN club_members pm ON pm.id = f.primary_member_id
     JOIN customers pc ON pc.id = pm.customer_id
     WHERE f.related_customer_id = ? AND f.share_authorized_by_member = 1 AND f.share_balance = 1`,
  )
    .bind(customer.id)
    .all<any>();
  for (const l of asRelated.results ?? []) {
    const t = await c.env.DB.prepare(`SELECT count(*) AS n FROM club_tickets WHERE member_id = ? AND status = 'active'`).bind(l.primary_member_id).first<any>();
    const r = await c.env.DB.prepare(`SELECT count(*) AS n FROM club_rewards WHERE member_id = ?`).bind(l.primary_member_id).first<any>();
    // Only shared balances are exposed, never the primary member's purchase history
    familyOf.push({
      link_id: l.id, relation_label: l.relation_label, primary_public_code: l.primary_public_code,
      primary_first_name: l.primary_first_name, primary_last_name: l.primary_last_name,
      shared_balances: { active_tickets: Number(t?.n ?? 0), rewards_available: Number(r?.n ?? 0) },
    });
  }
  return c.json({
    customer: { id: customer.id, ci: customer.ci, first_name: customer.first_name, last_name: customer.last_name, phone: customer.phone, email: customer.email },
    orders: orderList,
    club,
    family: { related_members: familyShared, shared_by_primaries: familyOf },
  });
});

portalRoutes.get("/orders/:id", requirePortal, async (c) => {
  const customer = c.get("portal_customer")!;
  const orderId = c.req.param("id");
  const order = await c.env.DB.prepare(
    `SELECT id, order_number, status, channel, subtotal_bob, discount_bob, total_bob, amount_paid_verified_bob, amount_pending_bob, created_at
     FROM orders WHERE id = ? AND customer_id = ?`,
  )
    .bind(orderId, customer.id)
    .first<any>();
  if (!order) throw new ApiError(404, "Orden no encontrada");
  const items = await c.env.DB.prepare(`SELECT product_name_snapshot, variant_label_snapshot, quantity, unit_price_bob, line_total_bob FROM order_items WHERE order_id = ?`)
    .bind(orderId)
    .all();
  const payments = await c.env.DB.prepare(
    `SELECT method, amount_bob, status, is_verified, created_at, verified_at FROM payments WHERE order_id = ? ORDER BY created_at ASC`,
  )
    .bind(orderId)
    .all();
  return c.json({ order, items: items.results ?? [], payments: payments.results ?? [] });
});
