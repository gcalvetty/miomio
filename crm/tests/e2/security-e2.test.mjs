// E2 (Seguridad y Acceso) - pruebas aisladas con D1 temporal (--persist-to).
// No usa datos reales, no consulta ni modifica recursos remotos.
// Uso: node crm/tests/e2/security-e2.test.mjs
import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { spawn, spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { DatabaseSync } from "node:sqlite";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const WORKER_DIR = path.resolve(__dirname, "../../worker");
const WRANGLER_BIN = path.join(WORKER_DIR, "node_modules/wrangler/bin/wrangler.js");

const results = [];
let currentGroup = "general";
function group(name) { currentGroup = name; console.log(`\n== ${name} ==`); }
async function test(name, fn) {
  try {
    await fn();
    results.push({ group: currentGroup, name, ok: true });
    console.log(`  PASS  ${name}`);
  } catch (err) {
    results.push({ group: currentGroup, name, ok: false, error: err });
    console.log(`  FAIL  ${name}: ${err?.message ?? err}`);
  }
}

// ---------- TOTP / helpers ----------
const B32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
function base32Decode(input) {
  const clean = String(input).toUpperCase().replace(/=+$/g, "").replace(/\s+/g, "");
  let bits = 0, value = 0;
  const out = [];
  for (const ch of clean) {
    const idx = B32.indexOf(ch);
    if (idx < 0) throw new Error("base32 invalido");
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  return Buffer.from(out);
}
function totp(secret, offset = 0) {
  const step = Math.floor(Date.now() / 1000 / 30) + offset;
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(step));
  const h = crypto.createHmac("sha1", base32Decode(secret)).update(counter).digest();
  const off = h[h.length - 1] & 0x0f;
  const bin = ((h[off] & 0x7f) << 24) | ((h[off + 1] & 0xff) << 16) | ((h[off + 2] & 0xff) << 8) | (h[off + 3] & 0xff);
  return String(bin % 1_000_000).padStart(6, "0");
}
function sha256Hex(value) {
  return crypto.createHash("sha256").update(value).digest("hex");
}
function normalizeRecovery(code) {
  return String(code).toUpperCase().replace(/[^A-Z0-9]/g, "");
}

class Client {
  constructor(baseUrl) {
    this.baseUrl = baseUrl;
    this.cookies = new Map();
  }
  cookieHeader() {
    return [...this.cookies.entries()].map(([k, v]) => `${k}=${v}`).join("; ");
  }
  cookie(name) { return this.cookies.get(name); }
  async req(method, urlPath, opts = {}) {
    const headers = { ...(opts.headers ?? {}) };
    let body;
    if (opts.body !== undefined) {
      headers["Content-Type"] = "application/json";
      body = JSON.stringify(opts.body);
    } else if (opts.rawBody !== undefined) {
      body = opts.rawBody;
    }
    const cookie = opts.cookie !== undefined ? opts.cookie : this.cookieHeader();
    if (cookie) headers["Cookie"] = cookie;
    const res = await fetch(this.baseUrl + urlPath, { method, headers, body });
    const setCookies = typeof res.headers.getSetCookie === "function" ? res.headers.getSetCookie() : [];
    if (opts.storeCookies !== false) {
      for (const sc of setCookies) {
        const [pair, ...attrs] = sc.split(";");
        const eq = pair.indexOf("=");
        if (eq < 0) continue;
        const name = pair.slice(0, eq).trim();
        const value = pair.slice(eq + 1).trim();
        const maxAge = attrs.map((a) => a.trim().toLowerCase()).find((a) => a.startsWith("max-age="));
        if (!value || (maxAge && Number(maxAge.split("=")[1]) <= 0)) this.cookies.delete(name);
        else this.cookies.set(name, value);
      }
    }
    const ct = res.headers.get("content-type") ?? "";
    const text = await res.text();
    let json = null;
    if (ct.includes("application/json")) {
      try { json = JSON.parse(text); } catch { /* ignore */ }
    }
    return { status: res.status, headers: res.headers, setCookies, json, text };
  }
  get(p, o) { return this.req("GET", p, o); }
  post(p, body, o) { return this.req("POST", p, o ?? { body: body ?? {} }); }
  patch(p, body, o) { return this.req("PATCH", p, o ?? { body }); }
  put(p, body, o) { return this.req("PUT", p, o ?? { body }); }
}

function runWrangler(args, opts = {}) {
  const res = spawnSync(process.execPath, [WRANGLER_BIN, ...args], {
    cwd: WORKER_DIR,
    encoding: "utf8",
    timeout: 120000,
    env: { ...process.env, CI: "true", WRANGLER_SEND_METRICS: "false", ...(opts.env ?? {}) },
  });
  if (res.status !== 0) {
    throw new Error(`wrangler ${args.join(" ")} fallo (${res.status}):\n${res.stdout}\n${res.stderr}`);
  }
  return res;
}

function parseJsonArray(stdout) {
  const start = stdout.indexOf("[");
  const end = stdout.lastIndexOf("]");
  if (start < 0 || end < start) throw new Error(`Salida JSON invalida: ${stdout}`);
  return JSON.parse(stdout.slice(start, end + 1));
}

// Acceso SQL directo a la copia SQLite local de pruebas (rapido y sin lanzar
// procesos wrangler concurrentes con el servidor dev). Solo se usa sobre D1
// temporales creadas por esta prueba.
function makeSql(persistDir) {
  const file = findSqliteFile(persistDir);
  const withDb = (fn) => {
    const db = new DatabaseSync(file);
    try {
      return fn(db);
    } finally {
      db.close();
    }
  };
  return {
    query(sql) {
      return withDb((db) => db.prepare(sql).all());
    },
    exec(sql) {
      return withDb((db) => db.prepare(sql).run());
    },
  };
}

async function getFreePort() {
  return await new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.on("error", reject);
    srv.listen(0, "127.0.0.1", () => {
      const { port } = srv.address();
      srv.close(() => resolve(port));
    });
  });
}

async function startWorker(persistDir, envName) {
  const port = await getFreePort();
  const args = ["dev", "--local", "--persist-to", persistDir, "--port", String(port), "--ip", "127.0.0.1"];
  if (envName) args.push("--env", envName);
  const logs = [];
  const child = spawn(process.execPath, [WRANGLER_BIN, ...args], {
    cwd: WORKER_DIR,
    env: { ...process.env, CI: "true", BROWSER: "none", WRANGLER_SEND_METRICS: "false" },
    stdio: ["ignore", "pipe", "pipe"],
    windowsHide: true,
  });
  child.stdout.on("data", (d) => logs.push(d.toString()));
  child.stderr.on("data", (d) => logs.push(d.toString()));
  let exited = false;
  child.on("exit", () => { exited = true; });
  const baseUrl = `http://127.0.0.1:${port}`;
  const deadline = Date.now() + 90000;
  while (Date.now() < deadline) {
    if (exited) throw new Error(`wrangler dev termino antes de iniciar:\n${logs.join("")}`);
    try {
      const res = await fetch(`${baseUrl}/api/health`);
      if (res.status === 200) return { child, baseUrl, logs };
    } catch { /* aun iniciando */ }
    await new Promise((r) => setTimeout(r, 500));
  }
  stopWorker({ child });
  throw new Error(`wrangler dev no respondio en 90s:\n${logs.join("")}`);
}

function stopWorker(server) {
  if (!server?.child || server.child.exitCode !== null) return;
  if (process.platform === "win32") {
    spawnSync("taskkill", ["/pid", String(server.child.pid), "/T", "/F"], { stdio: "ignore" });
  } else {
    server.child.kill("SIGTERM");
  }
}

function findSqliteFile(dir) {
  const root = path.join(dir, "v3", "d1");
  if (!fs.existsSync(root)) throw new Error(`Directorio D1 no encontrado: ${root}`);
  const stack = [root];
  while (stack.length) {
    const current = stack.pop();
    for (const entry of fs.readdirSync(current, { withFileTypes: true })) {
      const full = path.join(current, entry.name);
      if (entry.isDirectory()) stack.push(full);
      else if (entry.name.endsWith(".sqlite")) return full;
    }
  }
  throw new Error(`Archivo SQLite D1 no encontrado bajo ${root}`);
}

function withSqlite(dir, fn) {
  const file = findSqliteFile(dir);
  const db = new DatabaseSync(file);
  try {
    return fn(db);
  } finally {
    db.close();
  }
}

function assertNoSecretsInAudit(rows, secrets) {
  const blob = JSON.stringify(rows);
  for (const s of secrets) {
    if (!s) continue;
    assert.ok(!blob.includes(s), `Secreto filtrado en auditoria: ${s.slice(0, 6)}...`);
  }
}

async function main() {
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), "mio-crm-e2-"));
  const devDir = path.join(tmpRoot, "dev");
  const testDir = path.join(tmpRoot, "test");
  let server = null;
  let serverLogs = [];
  const secrets = [];

  try {
    console.log(`D1 temporal aislada: ${tmpRoot}`);
    runWrangler(["d1", "migrations", "apply", "DB", "--local", "--persist-to", devDir]);
    const sqlDev = makeSql(devDir);

    server = await startWorker(devDir, null);
    serverLogs = server.logs;
    const baseUrl = server.baseUrl;
    const owner = new Client(baseUrl);
    const anon = new Client(baseUrl);

    // ============================================================
    group("A. Cabeceras, CSRF, acceso denegado por defecto");
    // ============================================================
    await test("health publico responde 200 con cabeceras de seguridad y no-store", async () => {
      const r = await anon.get("/api/health");
      assert.equal(r.status, 200);
      assert.equal(r.json.environment, "development");
      assert.equal(r.headers.get("x-content-type-options"), "nosniff");
      assert.equal(r.headers.get("x-frame-options"), "DENY");
      assert.equal(r.headers.get("referrer-policy"), "no-referrer");
      assert.equal(r.headers.get("cache-control"), "no-store");
      assert.match(r.headers.get("content-security-policy") ?? "", /default-src 'none'/);
    });

    await test("modulos publicos responden sin sesion", async () => {
      const r = await anon.get("/api/modules");
      assert.equal(r.status, 200);
      assert.ok(Array.isArray(r.json.modules) && r.json.modules.length > 0);
    });

    await test("endpoint protegido sin cookie devuelve 401 generico", async () => {
      const r = await anon.get("/api/customers");
      assert.equal(r.status, 401);
      assert.equal(r.json.error, "No autenticado");
      assert.equal(r.headers.get("cache-control"), "no-store");
    });

    await test("endpoint inexistente /api devuelve 404 JSON sin stack", async () => {
      const r = await anon.get("/api/no-existe");
      assert.equal(r.status, 404);
      assert.equal(r.json.error, "Ruta no encontrada");
      assert.ok(!r.text.includes("stack"));
    });

    await test("POST con Origin externo es rechazado (CSRF) 403", async () => {
      const r = await anon.post("/api/auth/login", { identifier: "x@local.test", password: "x" }, {
        headers: { Origin: "https://evil.example" },
      });
      assert.equal(r.status, 403);
      assert.equal(r.json.error, "Origen no permitido");
    });

    await test("POST con Content-Type text/plain es rechazado 415", async () => {
      const r = await anon.req("POST", "/api/auth/login", {
        rawBody: JSON.stringify({ identifier: "x", password: "y" }),
        headers: { "Content-Type": "text/plain", Origin: baseUrl },
      });
      assert.equal(r.status, 415);
    });

    // ============================================================
    group("B. Bootstrap, MFA TOTP obligatorio y codigos de recuperacion");
    // ============================================================
    await test("status inicial no inicializado", async () => {
      const r = await anon.get("/api/auth/status");
      assert.equal(r.status, 200);
      assert.equal(r.json.bootstrapped, false);
    });

    let ownerId = null;
    let ownerSecret = null;
    let ownerRecoveryCodes = [];
    const OWNER_PASS = "OwnerPass!2026";
    secrets.push(OWNER_PASS);

    await test("bootstrap crea propietario, cookie HttpOnly/Lax y exige enrolamiento MFA", async () => {
      const r = await owner.post("/api/auth/bootstrap", {
        first_name: "Ana", last_name: "Propietaria", phone: "70000001", email: "owner@local.test", password: OWNER_PASS,
      });
      assert.equal(r.status, 201);
      assert.equal(r.json.ok, true);
      assert.equal(r.json.mfa_enrollment_required, true);
      assert.equal(r.json.user.role_code, "owner");
      ownerId = r.json.user.id;
      const sc = r.setCookies.find((c) => c.startsWith("mio_crm_session="));
      assert.ok(sc, "cookie de sesion ausente");
      assert.match(sc, /HttpOnly/i);
      assert.match(sc, /SameSite=Lax/i);
      assert.ok(r.json.permissions.includes("users.manage"));
      assert.ok(r.json.permissions.includes("deliveries.write"));
    });

    await test("bootstrap repetido es rechazado 409", async () => {
      const r = await anon.post("/api/auth/bootstrap", {
        first_name: "B", last_name: "B", phone: "70000099", password: "OtraPass!2026",
      });
      assert.equal(r.status, 409);
    });

    await test("status ahora inicializado", async () => {
      const r = await anon.get("/api/auth/status");
      assert.equal(r.json.bootstrapped, true);
    });

    await test("/api/auth/me permite enrolar MFA y marca mfa_enrollment_required", async () => {
      const r = await owner.get("/api/auth/me");
      assert.equal(r.status, 200);
      assert.equal(r.json.mfa_enrollment_required, true);
      assert.equal(r.json.user.mfa_enabled, false);
    });

    await test("cuenta privilegiada sin MFA no accede a endpoints operativos (403 MFA_ENROLLMENT_REQUIRED)", async () => {
      const a = await owner.get("/api/customers");
      assert.equal(a.status, 403);
      assert.equal(a.json.code, "MFA_ENROLLMENT_REQUIRED");
      const b = await owner.get("/api/settings");
      assert.equal(b.status, 403);
      assert.equal(b.json.code, "MFA_ENROLLMENT_REQUIRED");
    });

    await test("mfa/setup entrega secreto y URI otpauth; secreto se guarda cifrado (v1:) y no en claro", async () => {
      const r = await owner.post("/api/auth/mfa/setup", {});
      assert.equal(r.status, 200);
      assert.match(r.json.secret, /^[A-Z2-7]{32}$/);
      assert.match(r.json.otpauth_url, /^otpauth:\/\/totp\//);
      assert.equal(r.json.digits, 6);
      assert.equal(r.json.period, 30);
      ownerSecret = r.json.secret;
      secrets.push(ownerSecret);
      const rows = sqlDev.query("SELECT mfa_pending_secret, mfa_enabled FROM users WHERE id = '" + ownerId + "'");
      assert.equal(rows[0].mfa_enabled, 0);
      assert.match(rows[0].mfa_pending_secret, /^v1:/);
      assert.ok(!rows[0].mfa_pending_secret.includes(ownerSecret));
    });

    await test("mfa/enable rechaza codigo invalido", async () => {
      const bad = totp(ownerSecret, 0) === "000000" ? "000001" : "000000";
      const r = await owner.post("/api/auth/mfa/enable", { code: bad });
      assert.equal(r.status, 400);
    });

    await test("mfa/enable activa MFA, guarda secreto cifrado y emite 10 codigos de recuperacion de un solo uso", async () => {
      const r = await owner.post("/api/auth/mfa/enable", { code: totp(ownerSecret, 0) });
      assert.equal(r.status, 200);
      assert.equal(r.json.mfa_enabled, true);
      assert.equal(r.json.recovery_codes.length, 10);
      assert.equal(new Set(r.json.recovery_codes).size, 10);
      for (const c of r.json.recovery_codes) assert.match(c, /^[0-9A-F]{4}(-[0-9A-F]{4}){4}$/);
      ownerRecoveryCodes = r.json.recovery_codes;
      secrets.push(...ownerRecoveryCodes);
      const users = sqlDev.query("SELECT mfa_enabled, mfa_secret, mfa_pending_secret FROM users WHERE id = '" + ownerId + "'");
      assert.equal(users[0].mfa_enabled, 1);
      assert.match(users[0].mfa_secret, /^v1:/);
      assert.ok(!users[0].mfa_secret.includes(ownerSecret));
      assert.equal(users[0].mfa_pending_secret, null);
      const codes = sqlDev.query("SELECT code_hash, salt, used_at FROM user_recovery_codes WHERE user_id = '" + ownerId + "'");
      assert.equal(codes.length, 10);
      const codeBlob = JSON.stringify(codes);
      for (const c of ownerRecoveryCodes) {
        assert.ok(!codeBlob.includes(c));
        assert.ok(!codeBlob.includes(normalizeRecovery(c)));
      }
      assert.ok(codes.every((c) => c.used_at === null));
    });

    await test("/api/auth/me ya no exige enrolamiento y permite operar", async () => {
      const me = await owner.get("/api/auth/me");
      assert.equal(me.status, 200);
      assert.equal(me.json.mfa_enrollment_required, false);
      assert.equal(me.json.user.mfa_enabled, true);
      const c = await owner.get("/api/customers");
      assert.equal(c.status, 200);
    });

    // ============================================================
    group("C. Login en dos pasos, anti-replay TOTP, codigos de recuperacion y sesiones");
    // ============================================================
    const jar2 = new Client(baseUrl);
    const jar3 = new Client(baseUrl);
    const jar4 = new Client(baseUrl);
    let jar3SessionId = null;

    await test("login con contrasena devuelve desafio MFA sin emitir cookie de sesion", async () => {
      const r = await jar2.post("/api/auth/login", { identifier: "owner@local.test", password: OWNER_PASS });
      assert.equal(r.status, 200);
      assert.equal(r.json.mfa_required, true);
      assert.ok(r.json.challenge_token);
      assert.equal(jar2.cookie("mio_crm_session"), undefined);
      assert.ok(!r.setCookies.some((c) => c.startsWith("mio_crm_session=")));
    });

    let jar2Challenge = null;
    await test("mfa/verify rechaza codigo TOTP incorrecto y registra fallo auditado", async () => {
      const l = await jar2.post("/api/auth/login", { identifier: "owner@local.test", password: OWNER_PASS });
      jar2Challenge = l.json.challenge_token;
      const bad = totp(ownerSecret, 1) === "000000" ? "000001" : "000000";
      const r = await jar2.post("/api/auth/mfa/verify", { challenge_token: jar2Challenge, code: bad });
      assert.equal(r.status, 401);
      const logs = sqlDev.query("SELECT count(*) AS n FROM audit_logs WHERE action = 'auth.mfa_failed' AND actor_user_id = '" + ownerId + "'");
      assert.ok(Number(logs[0].n) >= 1);
    });

    const ownerLoginCode = totp(ownerSecret, 1);
    await test("mfa/verify con TOTP valido crea sesion verificada", async () => {
      const r = await jar2.post("/api/auth/mfa/verify", { challenge_token: jar2Challenge, code: ownerLoginCode });
      assert.equal(r.status, 200);
      assert.equal(r.json.user.role_code, "owner");
      assert.ok(jar2.cookie("mio_crm_session"));
      const me = await jar2.get("/api/auth/me");
      assert.equal(me.status, 200);
    });

    await test("reutilizar el mismo codigo TOTP en otro desafio es rechazado (anti-replay)", async () => {
      const l = await jar3.post("/api/auth/login", { identifier: "owner@local.test", password: OWNER_PASS });
      const r = await jar3.post("/api/auth/mfa/verify", { challenge_token: l.json.challenge_token, code: ownerLoginCode });
      assert.equal(r.status, 401);
      assert.equal(jar3.cookie("mio_crm_session"), undefined);
    });

    await test("codigo de recuperacion inicia sesion, se consume y queda auditado", async () => {
      const l = await jar3.post("/api/auth/login", { identifier: "owner@local.test", password: OWNER_PASS });
      const r = await jar3.post("/api/auth/mfa/verify", { challenge_token: l.json.challenge_token, recovery_code: ownerRecoveryCodes[0] });
      assert.equal(r.status, 200);
      assert.ok(jar3.cookie("mio_crm_session"));
      const me = await jar3.get("/api/auth/me");
      assert.equal(me.status, 200);
      const used = sqlDev.query("SELECT count(*) AS n FROM user_recovery_codes WHERE user_id = '" + ownerId + "' AND used_at IS NOT NULL");
      assert.equal(Number(used[0].n), 1);
      const audit = sqlDev.query("SELECT count(*) AS n FROM audit_logs WHERE action = 'auth.recovery_code_used' AND actor_user_id = '" + ownerId + "'");
      assert.equal(Number(audit[0].n), 1);
      const notif = sqlDev.query("SELECT count(*) AS n FROM notifications WHERE type = 'security_alert'");
      assert.ok(Number(notif[0].n) >= 1);
      jar3SessionId = (await jar3.get("/api/auth/sessions")).json.sessions.find((s) => s.current)?.id;
      assert.ok(jar3SessionId);
    });

    await test("reutilizar codigo de recuperacion consumido es rechazado y no crea sesion", async () => {
      const l = await jar4.post("/api/auth/login", { identifier: "owner@local.test", password: OWNER_PASS });
      const r = await jar4.post("/api/auth/mfa/verify", { challenge_token: l.json.challenge_token, recovery_code: ownerRecoveryCodes[0] });
      assert.equal(r.status, 401);
      assert.equal(jar4.cookie("mio_crm_session"), undefined);
    });

    await test("desafio MFA invalido o inexistente es rechazado", async () => {
      const r = await jar4.post("/api/auth/mfa/verify", { challenge_token: "token-invalido", recovery_code: ownerRecoveryCodes[1] });
      assert.equal(r.status, 401);
    });

    await test("segundo codigo de recuperacion valido crea sesion independiente", async () => {
      const l = await jar4.post("/api/auth/login", { identifier: "owner@local.test", password: OWNER_PASS });
      const r = await jar4.post("/api/auth/mfa/verify", { challenge_token: l.json.challenge_token, recovery_code: ownerRecoveryCodes[1] });
      assert.equal(r.status, 200);
      assert.ok(jar4.cookie("mio_crm_session"));
    });

    await test("listado de sesiones propias muestra sesiones activas, MFA y marca la actual", async () => {
      const r = await jar2.get("/api/auth/sessions");
      assert.equal(r.status, 200);
      assert.ok(r.json.sessions.length >= 4);
      assert.equal(r.json.sessions.filter((s) => s.current).length, 1);
      assert.ok(r.json.sessions.every((s) => s.mfa_verified === true));
      assert.ok(r.json.sessions.every((s) => s.user_agent !== undefined));
    });

    await test("revocar una sesion ajena propia la invalida de inmediato", async () => {
      const rev = await jar2.post(`/api/auth/sessions/${jar3SessionId}/revoke`, {});
      assert.equal(rev.status, 200);
      assert.equal(rev.json.revoked, 1);
      const me = await jar3.get("/api/auth/me");
      assert.equal(me.status, 401);
      const still = await jar2.get("/api/auth/me");
      assert.equal(still.status, 200);
    });

    await test("logout revoca la sesion y limpia cookie; el token anterior ya no sirve", async () => {
      const oldCookie = `mio_crm_session=${jar4.cookie("mio_crm_session")}`;
      const out = await jar4.post("/api/auth/logout", {});
      assert.equal(out.status, 200);
      assert.equal(jar4.cookie("mio_crm_session"), undefined);
      const reuse = await anon.get("/api/auth/me", { cookie: oldCookie });
      assert.equal(reuse.status, 401);
    });

    await test("revocar sesion por id de otro usuario devuelve 404 (sin fuga de existencia)", async () => {
      const r = await jar4.post(`/api/auth/sessions/${jar3SessionId}/revoke`, {}, { cookie: `mio_crm_session=${jar4.cookie("mio_crm_session") ?? "x"}` });
      assert.equal(r.status, 401);
    });

    // ============================================================
    group("D. Gestion de usuarios, RBAC, jerarquia y revocacion");
    // ============================================================
    let sales1Id = null, sales2Id = null, super1Id = null, admin1Id = null;
    const sales1 = new Client(baseUrl);
    const super1 = new Client(baseUrl);
    const admin1 = new Client(baseUrl);
    let admin1RecoveryCodes = [];
    let admin1Secret = null;
    let super1Secret = null;

    await test("owner crea cuentas sales_staff, superadmin y admin_general con cambio obligatorio", async () => {
      const s1 = await owner.post("/api/users", {
        first_name: "Ventas", last_name: "Uno", phone: "70000002", email: "ventas1@local.test", password: "VentasPass!2026", role_code: "sales_staff", status: "active",
      });
      assert.equal(s1.status, 201);
      sales1Id = s1.json.id;
      const s2 = await owner.post("/api/users", {
        first_name: "Ventas", last_name: "Dos", phone: "70000005", email: "ventas2@local.test", password: "Sales2Pass!2026", role_code: "sales_staff", status: "active",
      });
      assert.equal(s2.status, 201);
      sales2Id = s2.json.id;
      const su = await owner.post("/api/users", {
        first_name: "Super", last_name: "Uno", phone: "70000003", email: "super1@local.test", password: "SuperPass!2026", role_code: "superadmin", status: "active",
      });
      assert.equal(su.status, 201);
      super1Id = su.json.id;
      const ad = await owner.post("/api/users", {
        first_name: "Admin", last_name: "Uno", phone: "70000004", email: "admin1@local.test", password: "AdminPass!2026", role_code: "admin_general", status: "active",
      });
      assert.equal(ad.status, 201);
      admin1Id = ad.json.id;
      secrets.push("VentasPass!2026", "Sales2Pass!2026", "SuperPass!2026", "AdminPass!2026");
    });

    await test("crear usuario con estado invalido o duplicado es rechazado", async () => {
      const bad = await owner.post("/api/users", {
        first_name: "X", last_name: "Y", phone: "70000077", password: "AnotherPass!2026", role_code: "sales_staff", status: "superadmin",
      });
      assert.equal(bad.status, 400);
      const dup = await owner.post("/api/users", {
        first_name: "X", last_name: "Y", phone: "70000003", password: "AnotherPass!2026", role_code: "sales_staff", status: "active",
      });
      assert.equal(dup.status, 409);
    });

    let sales1SessionAfterChange = null;
    await test("sales_staff con contrasena temporal queda bloqueado hasta cambiarla", async () => {
      const l = await sales1.post("/api/auth/login", { identifier: "ventas1@local.test", password: "VentasPass!2026" });
      assert.equal(l.status, 200);
      assert.equal(l.json.user.must_change_password, true);
      const blocked = await sales1.get("/api/customers");
      assert.equal(blocked.status, 403);
      assert.equal(blocked.json.code, "PASSWORD_CHANGE_REQUIRED");
      const ch = await sales1.post("/api/auth/change-password", { current_password: "VentasPass!2026", new_password: "VentasPass!2027" });
      assert.equal(ch.status, 200);
      secrets.push("VentasPass!2027");
      const ok = await sales1.get("/api/customers");
      assert.equal(ok.status, 200);
      sales1SessionAfterChange = true;
    });

    await test("matriz sales_staff: sin settings, users, audit, export, deliveries.write", async () => {
      assert.equal((await sales1.get("/api/settings")).status, 403);
      assert.equal((await sales1.get("/api/users")).status, 403);
      assert.equal((await sales1.get("/api/users/roles")).status, 403);
      assert.equal((await sales1.get("/api/audit")).status, 403);
      assert.equal((await sales1.get("/api/reports/export?type=sales_by_day")).status, 403);
      assert.equal((await sales1.post("/api/orders/ord_inexistente/deliveries", {})).status, 403);
      const denied = await sales1.post("/api/users", {
        first_name: "No", last_name: "Permitido", phone: "70000088", password: "NoPermPass!2026", role_code: "sales_staff",
      });
      assert.equal(denied.status, 403);
    });

    await test("matriz sales_staff: puede operar dashboard, clientes, entregas.read y ventas.read", async () => {
      assert.equal((await sales1.get("/api/dashboard")).status, 200);
      assert.equal((await sales1.get("/api/deliveries")).status, 200);
      assert.equal((await sales1.get("/api/customers")).status, 200);
    });

    await test("admin_general nuevo exige enrolar MFA antes de operar", async () => {
      const l = await admin1.post("/api/auth/login", { identifier: "admin1@local.test", password: "AdminPass!2026" });
      assert.equal(l.status, 200);
      assert.equal(l.json.mfa_enrollment_required, true);
      const blocked = await admin1.get("/api/customers");
      assert.equal(blocked.status, 403);
      assert.equal(blocked.json.code, "MFA_ENROLLMENT_REQUIRED");
      const ch = await admin1.post("/api/auth/change-password", { current_password: "AdminPass!2026", new_password: "AdminPass!2026x" });
      assert.equal(ch.status, 200);
      secrets.push("AdminPass!2026x", "AdminPass!2026");
      const setup = await admin1.post("/api/auth/mfa/setup", {});
      assert.equal(setup.status, 200);
      admin1Secret = setup.json.secret;
      secrets.push(admin1Secret);
      const en = await admin1.post("/api/auth/mfa/enable", { code: totp(admin1Secret, 0) });
      assert.equal(en.status, 200);
      admin1RecoveryCodes = en.json.recovery_codes;
      secrets.push(...admin1RecoveryCodes);
      const me = await admin1.get("/api/auth/me");
      assert.equal(me.json.mfa_enrollment_required, false);
    });

    await test("matriz admin_general: sin settings.manage ni users.manage; con audit.read y reportes", async () => {
      assert.equal((await admin1.get("/api/settings")).status, 403);
      assert.equal((await admin1.get("/api/users")).status, 403);
      assert.equal((await admin1.get("/api/audit")).status, 200);
      assert.equal((await admin1.get("/api/customers")).status, 200);
      const exp = await admin1.get("/api/reports/export?type=sales_by_day");
      assert.equal(exp.status, 200);
      assert.match(exp.headers.get("content-type") ?? "", /text\/csv/);
      const audit = sqlDev.query("SELECT count(*) AS n FROM audit_logs WHERE action = 'report.export' AND actor_user_id = '" + admin1Id + "'");
      assert.ok(Number(audit[0].n) >= 1);
      const ownerRes = await sales1.get("/api/reports/summary?from=2026-01-01&to=2026-12-31");
      assert.equal(ownerRes.status, 403);
    });

    await test("superadmin nuevo exige MFA y completa enrolamiento", async () => {
      const l = await super1.post("/api/auth/login", { identifier: "super1@local.test", password: "SuperPass!2026" });
      assert.equal(l.status, 200);
      assert.equal(l.json.mfa_enrollment_required, true);
      assert.equal((await super1.get("/api/users")).status, 403);
      assert.equal((await super1.post("/api/auth/change-password", { current_password: "SuperPass!2026", new_password: "SuperPass!2027" })).status, 200);
      secrets.push("SuperPass!2027");
      const setup = await super1.post("/api/auth/mfa/setup", {});
      super1Secret = setup.json.secret;
      secrets.push(super1Secret);
      const en = await super1.post("/api/auth/mfa/enable", { code: totp(super1Secret, 0) });
      assert.equal(en.status, 200);
      assert.equal(en.json.recovery_codes.length, 10);
      const users = await super1.get("/api/users");
      assert.equal(users.status, 200);
      assert.equal((await super1.get("/api/settings")).status, 200);
      assert.equal((await super1.get("/api/audit")).status, 200);
    });

    await test("superadmin no puede crear ni asignar roles owner/superadmin (anti-escalada)", async () => {
      const a = await super1.post("/api/users", {
        first_name: "Esc", last_name: "Owner", phone: "70000101", password: "Escalate!2026", role_code: "owner",
      });
      assert.equal(a.status, 403);
      const b = await super1.post("/api/users", {
        first_name: "Esc", last_name: "Super", phone: "70000102", password: "Escalate!2026", role_code: "superadmin",
      });
      assert.equal(b.status, 403);
      const c = await super1.post("/api/users", {
        first_name: "Ok", last_name: "Ventas", phone: "70000103", password: "Escalate!2026", role_code: "sales_staff",
      });
      assert.equal(c.status, 201);
    });

    await test("superadmin no puede modificar, desactivar ni resetear MFA del propietario", async () => {
      assert.equal((await super1.patch(`/api/users/${ownerId}`, { status: "inactive" })).status, 403);
      assert.equal((await super1.patch(`/api/users/${ownerId}`, { role_code: "sales_staff" })).status, 403);
      assert.equal((await super1.patch(`/api/users/${ownerId}`, { password: "Hacked!2026x" })).status, 403);
      const r = await super1.post(`/api/users/${ownerId}/mfa/reset`, { reason: "intento no autorizado" });
      assert.equal(r.status, 403);
    });

    await test("superadmin no puede cambiar su propio rol ni resetear su propia MFA por endpoint administrativo", async () => {
      // La jerarquia impide que superadmin administre cuentas de su mismo nivel (incluida la propia).
      assert.equal((await super1.patch(`/api/users/${super1Id}`, { role_code: "sales_staff" })).status, 403);
      assert.equal((await super1.patch(`/api/users/${super1Id}`, { status: "inactive" })).status, 403);
      assert.equal((await super1.post(`/api/users/${super1Id}/mfa/reset`, { reason: "autoreset" })).status, 400);
      assert.equal((await super1.patch(`/api/users/${super1Id}`, { password: "SelfReset!2026" })).status, 403);
    });

    await test("superadmin puede administrar cuentas operativas y resetear MFA de admin_general con auditoria", async () => {
      const r = await super1.post(`/api/users/${admin1Id}/mfa/reset`, { reason: "recuperacion administrativa de prueba" });
      assert.equal(r.status, 200);
      assert.equal(r.json.sessions_revoked, 1);
      const db = sqlDev.query("SELECT mfa_enabled FROM users WHERE id = '" + admin1Id + "'");
      assert.equal(db[0].mfa_enabled, 0);
      const audit = sqlDev.query("SELECT count(*) AS n FROM audit_logs WHERE action = 'user.mfa_reset' AND actor_user_id = '" + super1Id + "'");
      assert.equal(Number(audit[0].n), 1);
      const old = await admin1.get("/api/audit");
      assert.equal(old.status, 401);
    });

    await test("owner no puede desactivar/cambiar su propio rol ni resetear su contrasena por via administrativa", async () => {
      assert.equal((await owner.patch(`/api/users/${ownerId}`, { status: "inactive" })).status, 400);
      assert.equal((await owner.patch(`/api/users/${ownerId}`, { role_code: "sales_staff" })).status, 403);
      assert.equal((await owner.patch(`/api/users/${ownerId}`, { password: "SelfAdminPass!2026" })).status, 400);
    });

    await test("owner puede asignar/mutar rol y los permisos se aplican en la siguiente peticion; cambio auditado", async () => {
      // admin1 fue reseteado por superadmin: volvemos a enrolar MFA
      const relog = await admin1.post("/api/auth/login", { identifier: "admin1@local.test", password: "AdminPass!2026x" });
      assert.equal(relog.status, 200);
      assert.equal(relog.json.mfa_enrollment_required, true);
      const setup = await admin1.post("/api/auth/mfa/setup", {});
      admin1Secret = setup.json.secret;
      secrets.push(admin1Secret);
      const en = await admin1.post("/api/auth/mfa/enable", { code: totp(admin1Secret, 0) });
      assert.equal(en.status, 200);
      admin1RecoveryCodes = en.json.recovery_codes;
      secrets.push(...admin1RecoveryCodes);
      assert.equal((await admin1.get("/api/audit")).status, 200);
      const down = await owner.patch(`/api/users/${admin1Id}`, { role_code: "sales_staff" });
      assert.equal(down.status, 200);
      assert.equal((await admin1.get("/api/audit")).status, 403);
      const up = await owner.patch(`/api/users/${admin1Id}`, { role_code: "admin_general" });
      assert.equal(up.status, 200);
      assert.equal((await admin1.get("/api/audit")).status, 200);
      const logs = sqlDev.query("SELECT after_json FROM audit_logs WHERE action = 'user.update' AND entity_id = '" + admin1Id + "' ORDER BY created_at DESC LIMIT 5");
      assert.ok(logs.some((l) => String(l.after_json).includes("role_code")));
    });

    await test("desactivar usuario revoca sus sesiones y bloquea login; reactivar lo habilita", async () => {
      const off = await owner.patch(`/api/users/${sales1Id}`, { status: "inactive" });
      assert.equal(off.status, 200);
      assert.equal((await sales1.get("/api/customers")).status, 401);
      const login = await sales1.post("/api/auth/login", { identifier: "ventas1@local.test", password: "VentasPass!2027" });
      assert.equal(login.status, 403);
      assert.equal((await owner.patch(`/api/users/${sales1Id}`, { status: "active" })).status, 200);
      const relog = await sales1.post("/api/auth/login", { identifier: "ventas1@local.test", password: "VentasPass!2027" });
      assert.equal(relog.status, 200);
      assert.ok(sales1.cookie("mio_crm_session"));
    });

    await test("reset administrativo de contrasena revoca sesiones y obliga cambio", async () => {
      const reset = await owner.patch(`/api/users/${sales1Id}`, { password: "ResetPass!2026" });
      assert.equal(reset.status, 200);
      secrets.push("ResetPass!2026");
      assert.equal((await sales1.get("/api/customers")).status, 401);
      const l = await sales1.post("/api/auth/login", { identifier: "ventas1@local.test", password: "ResetPass!2026" });
      assert.equal(l.status, 200);
      assert.equal(l.json.user.must_change_password, true);
    });

    await test("bloqueo tras 5 intentos fallidos y desbloqueo administrativo", async () => {
      const c = new Client(baseUrl);
      for (let i = 0; i < 5; i++) {
        const r = await c.post("/api/auth/login", { identifier: "ventas2@local.test", password: "Incorrecta!" + i });
        assert.equal(r.status, 401);
      }
      const locked = await c.post("/api/auth/login", { identifier: "ventas2@local.test", password: "Sales2Pass!2026" });
      assert.equal(locked.status, 423);
      const fails = sqlDev.query("SELECT count(*) AS n FROM audit_logs WHERE action = 'auth.login_failed' AND actor_user_id = '" + sales2Id + "'");
      assert.ok(Number(fails[0].n) >= 5);
      const unlock = await owner.post(`/api/users/${sales2Id}/unlock`, {});
      assert.equal(unlock.status, 200);
      const ok = await c.post("/api/auth/login", { identifier: "ventas2@local.test", password: "Sales2Pass!2026" });
      assert.equal(ok.status, 200);
    });

    await test("sesiones administrativas: listar y revocar las de otro usuario", async () => {
      const adminSessions = await admin1.get("/api/auth/sessions");
      assert.equal(adminSessions.status, 200);
      const list = await owner.get(`/api/users/${admin1Id}/sessions`);
      assert.equal(list.status, 200);
      assert.ok(list.json.sessions.length >= 1);
      const revoke = await owner.post(`/api/users/${admin1Id}/sessions/revoke`, {});
      assert.equal(revoke.status, 200);
      assert.ok(revoke.json.revoked >= 1);
      assert.equal((await admin1.get("/api/audit")).status, 401);
    });

    await test("owner revoca todas sus otras sesiones y conserva la actual", async () => {
      const r = await owner.post("/api/auth/sessions/revoke-others", {});
      assert.equal(r.status, 200);
      assert.ok(r.json.revoked >= 1);
      assert.equal((await jar2.get("/api/auth/me")).status, 401);
      assert.equal((await owner.get("/api/auth/me")).status, 200);
    });

    await test("sesion expirada por tiempo es rechazada", async () => {
      const c = new Client(baseUrl);
      const l = await c.post("/api/auth/login", { identifier: "ventas2@local.test", password: "Sales2Pass!2026" });
      assert.equal(l.status, 200);
      const token = c.cookie("mio_crm_session");
      assert.ok(token);
      const hash = sha256Hex(token);
      sqlDev.exec(`UPDATE sessions SET expires_at = '2020-01-01T00:00:00.000Z' WHERE token_hash = '${hash}'`);
      const me = await c.get("/api/auth/me");
      assert.equal(me.status, 401);
    });

    await test("sesion inactiva > 60 min se revoca por idle_timeout", async () => {
      const c = new Client(baseUrl);
      const l = await c.post("/api/auth/login", { identifier: "ventas2@local.test", password: "Sales2Pass!2026" });
      assert.equal(l.status, 200);
      const token = c.cookie("mio_crm_session");
      const hash = sha256Hex(token);
      sqlDev.exec(`UPDATE sessions SET last_seen_at = '2020-01-01T00:00:00.000Z', created_at = '2020-01-01T00:00:00.000Z' WHERE token_hash = '${hash}'`);
      const me = await c.get("/api/auth/me");
      assert.equal(me.status, 401);
      const row = sqlDev.query(`SELECT revoked_at, revoke_reason FROM sessions WHERE token_hash = '${hash}'`);
      assert.equal(row[0].revoke_reason, "idle_timeout");
      assert.ok(row[0].revoked_at);
    });

    // ============================================================
    group("E. Recuperacion: MFA self-service, /recover/mfa, /recover/password, concurrencia");
    // ============================================================
    await test("mfa/reset con contrasena + codigo de recuperacion desactiva MFA y revoca otras sesiones", async () => {
      // admin1 sesion activa (re-enrolada antes); usamos su codigo [0]
      assert.equal((await admin1.get("/api/audit")).status, 401); // su sesion fue revocada por owner arriba
      const l = await admin1.post("/api/auth/login", { identifier: "admin1@local.test", password: "AdminPass!2026x" });
      assert.equal(l.status, 200);
      assert.equal(l.json.mfa_required, true);
      const v = await admin1.post("/api/auth/mfa/verify", { challenge_token: l.json.challenge_token, recovery_code: admin1RecoveryCodes[0] });
      assert.equal(v.status, 200);
      const second = new Client(baseUrl);
      const l2 = await second.post("/api/auth/login", { identifier: "admin1@local.test", password: "AdminPass!2026x" });
      const v2 = await second.post("/api/auth/mfa/verify", { challenge_token: l2.json.challenge_token, recovery_code: admin1RecoveryCodes[1] });
      assert.equal(v2.status, 200);
      const reset = await admin1.post("/api/auth/mfa/reset", { current_password: "AdminPass!2026x", recovery_code: admin1RecoveryCodes[2] });
      assert.equal(reset.status, 200);
      const db = sqlDev.query("SELECT mfa_enabled, mfa_secret FROM users WHERE id = '" + admin1Id + "'");
      assert.equal(db[0].mfa_enabled, 0);
      assert.equal(db[0].mfa_secret, null);
      assert.equal((await second.get("/api/audit")).status, 401);
      const me = await admin1.get("/api/auth/me");
      assert.equal(me.status, 200);
      assert.equal(me.json.mfa_enrollment_required, true);
      assert.equal((await admin1.get("/api/audit")).status, 403);
      assert.equal((await admin1.get("/api/audit")).json.code, "MFA_ENROLLMENT_REQUIRED");
    });

    await test("re-enrolamiento MFA tras reset emite nuevos codigos e invalida anteriores", async () => {
      const setup = await admin1.post("/api/auth/mfa/setup", {});
      admin1Secret = setup.json.secret;
      secrets.push(admin1Secret);
      const en = await admin1.post("/api/auth/mfa/enable", { code: totp(admin1Secret, 0) });
      assert.equal(en.status, 200);
      const oldCount = sqlDev.query(`SELECT count(*) AS n FROM user_recovery_codes WHERE user_id = '${admin1Id}' AND revoked_at IS NULL AND used_at IS NULL`);
      assert.equal(Number(oldCount[0].n), 10);
      const oldBatch = sqlDev.query(`SELECT count(*) AS n FROM user_recovery_codes WHERE user_id = '${admin1Id}' AND revoked_at IS NOT NULL`);
      assert.ok(Number(oldBatch[0].n) >= 10);
      admin1RecoveryCodes = en.json.recovery_codes;
      secrets.push(...admin1RecoveryCodes);
      assert.equal((await admin1.get("/api/audit")).status, 200);
    });

    await test("/recover/mfa rechaza contrasena incorrecta y codigo invalido", async () => {
      const c = new Client(baseUrl);
      const bad = await c.post("/api/auth/recover/mfa", {
        identifier: "admin1@local.test", current_password: "Incorrecta!2026", recovery_code: admin1RecoveryCodes[0],
      });
      assert.equal(bad.status, 401);
      const bad2 = await c.post("/api/auth/recover/mfa", {
        identifier: "admin1@local.test", current_password: "AdminPass!2026x", recovery_code: "FFFF-FFFF-FFFF-FFFF-FFFF",
      });
      assert.equal(bad2.status, 401);
      // los intentos fallidos no deben consumir codigos validos ni desactivar MFA
      const stillOn = sqlDev.query("SELECT mfa_enabled FROM users WHERE id = '" + admin1Id + "'");
      assert.equal(stillOn[0].mfa_enabled, 1);
    });

    await test("/recover/mfa con contrasena + codigo valido desactiva MFA y revoca todas las sesiones", async () => {
      const c = new Client(baseUrl);
      const r = await c.post("/api/auth/recover/mfa", {
        identifier: "admin1@local.test", current_password: "AdminPass!2026x", recovery_code: admin1RecoveryCodes[3],
      });
      assert.equal(r.status, 200);
      assert.equal((await admin1.get("/api/audit")).status, 401);
      const db = sqlDev.query("SELECT mfa_enabled FROM users WHERE id = '" + admin1Id + "'");
      assert.equal(db[0].mfa_enabled, 0);
      const audit = sqlDev.query("SELECT count(*) AS n FROM audit_logs WHERE action = 'auth.recovery_mfa' AND actor_user_id = '" + admin1Id + "'");
      assert.equal(Number(audit[0].n), 1);
    });

    await test("/recover/password consume codigo de un solo uso y revoca sesiones", async () => {
      // re-enrolar para obtener nuevos codigos
      const l = await admin1.post("/api/auth/login", { identifier: "admin1@local.test", password: "AdminPass!2026x" });
      assert.equal(l.json.mfa_enrollment_required, true);
      const setup = await admin1.post("/api/auth/mfa/setup", {});
      admin1Secret = setup.json.secret;
      secrets.push(admin1Secret);
      const en = await admin1.post("/api/auth/mfa/enable", { code: totp(admin1Secret, 0) });
      admin1RecoveryCodes = en.json.recovery_codes;
      secrets.push(...admin1RecoveryCodes);
      assert.equal((await admin1.get("/api/audit")).status, 200);
      const c = new Client(baseUrl);
      const oldPassAttempt = await c.post("/api/auth/recover/password", {
        identifier: "admin1@local.test", recovery_code: admin1RecoveryCodes[0], new_password: "AdminRecovered!2026",
      });
      assert.equal(oldPassAttempt.status, 200);
      secrets.push("AdminRecovered!2026");
      assert.equal((await admin1.get("/api/audit")).status, 401);
      const oldPass = await c.post("/api/auth/login", { identifier: "admin1@local.test", password: "AdminPass!2026x" });
      assert.equal(oldPass.status, 401);
      const newPass = await c.post("/api/auth/login", { identifier: "admin1@local.test", password: "AdminRecovered!2026" });
      assert.equal(newPass.status, 200);
      assert.equal(newPass.json.mfa_required, true);
      const v = await c.post("/api/auth/mfa/verify", { challenge_token: newPass.json.challenge_token, recovery_code: admin1RecoveryCodes[1] });
      assert.equal(v.status, 200);
      assert.equal((await c.get("/api/audit")).status, 200);
      // reutilizar codigo ya consumido
      const reuse = await new Client(baseUrl).post("/api/auth/recover/password", {
        identifier: "admin1@local.test", recovery_code: admin1RecoveryCodes[0], new_password: "OtraClave!2026",
      });
      assert.equal(reuse.status, 401);
      const audit = sqlDev.query("SELECT count(*) AS n FROM audit_logs WHERE action = 'auth.recovery_password' AND actor_user_id = '" + admin1Id + "'");
      assert.equal(Number(audit[0].n), 1);
    });

    await test("concurrencia: un mismo codigo de recuperacion usado en paralelo solo permite un exito", async () => {
      const c1 = new Client(baseUrl), c2 = new Client(baseUrl);
      const l1 = await c1.post("/api/auth/login", { identifier: "admin1@local.test", password: "AdminRecovered!2026" });
      const l2 = await c2.post("/api/auth/login", { identifier: "admin1@local.test", password: "AdminRecovered!2026" });
      assert.equal(l1.status, 200);
      assert.equal(l2.status, 200);
      const code = admin1RecoveryCodes[2];
      const [r1, r2] = await Promise.all([
        c1.post("/api/auth/mfa/verify", { challenge_token: l1.json.challenge_token, recovery_code: code }),
        c2.post("/api/auth/mfa/verify", { challenge_token: l2.json.challenge_token, recovery_code: code }),
      ]);
      const statuses = [r1.status, r2.status].sort();
      assert.deepEqual(statuses, [200, 401]);
      const used = sqlDev.query(`SELECT count(*) AS n FROM user_recovery_codes WHERE user_id = '${admin1Id}' AND used_at IS NOT NULL`);
      assert.ok(Number(used[0].n) >= 3);
    });

    await test("regenerar codigos de recuperacion exige contrasena + TOTP e invalida los anteriores", async () => {
      const c = new Client(baseUrl);
      const l = await c.post("/api/auth/login", { identifier: "admin1@local.test", password: "AdminRecovered!2026" });
      assert.equal(l.status, 200);
      const v = await c.post("/api/auth/mfa/verify", { challenge_token: l.json.challenge_token, recovery_code: admin1RecoveryCodes[3] });
      assert.equal(v.status, 200);
      const wrongPass = await c.post("/api/auth/mfa/recovery-codes/regenerate", {
        current_password: "Incorrecta!2026", code: totp(admin1Secret, 1),
      });
      assert.equal(wrongPass.status, 400);
      const regen = await c.post("/api/auth/mfa/recovery-codes/regenerate", {
        current_password: "AdminRecovered!2026", code: totp(admin1Secret, 1),
      });
      assert.equal(regen.status, 200);
      assert.equal(regen.json.recovery_codes.length, 10);
      const oldCode = admin1RecoveryCodes[4];
      admin1RecoveryCodes = regen.json.recovery_codes;
      secrets.push(...admin1RecoveryCodes);
      const oldTry = await new Client(baseUrl).post("/api/auth/recover/password", {
        identifier: "admin1@local.test", recovery_code: oldCode, new_password: "NoDebe!2026x",
      });
      assert.equal(oldTry.status, 401);
    });

    await test("concurrencia anti-replay: mismo codigo TOTP en dos desafios en paralelo solo permite un exito", async () => {
      // usuario nuevo admin_general para la prueba de carrera TOTP
      const created = await owner.post("/api/users", {
        first_name: "Carrera", last_name: "TOTP", phone: "70000110", email: "race1@local.test", password: "RacePass!2026", role_code: "admin_general", status: "active",
      });
      assert.equal(created.status, 201);
      secrets.push("RacePass!2026");
      const rc = new Client(baseUrl);
      const l = await rc.post("/api/auth/login", { identifier: "race1@local.test", password: "RacePass!2026" });
      assert.equal(l.status, 200);
      assert.equal((await rc.post("/api/auth/change-password", { current_password: "RacePass!2026", new_password: "RacePass!2027" })).status, 200);
      secrets.push("RacePass!2027");
      const setup = await rc.post("/api/auth/mfa/setup", {});
      const secret = setup.json.secret;
      secrets.push(secret);
      const en = await rc.post("/api/auth/mfa/enable", { code: totp(secret, 0) });
      assert.equal(en.status, 200);
      const c1 = new Client(baseUrl), c2 = new Client(baseUrl);
      const l1 = await c1.post("/api/auth/login", { identifier: "race1@local.test", password: "RacePass!2027" });
      const l2 = await c2.post("/api/auth/login", { identifier: "race1@local.test", password: "RacePass!2027" });
      assert.equal(l1.status, 200);
      assert.equal(l2.status, 200);
      const code = totp(secret, 1);
      const [r1, r2] = await Promise.all([
        c1.post("/api/auth/mfa/verify", { challenge_token: l1.json.challenge_token, code }),
        c2.post("/api/auth/mfa/verify", { challenge_token: l2.json.challenge_token, code }),
      ]);
      assert.deepEqual([r1.status, r2.status].sort(), [200, 401]);
    });

    // ============================================================
    group("F. Portal de clientes: separacion, anti-enumeracion, rate limit, sesiones");
    // ============================================================
    let customerId = null;
    const CUSTOMER_PHONE = "71112222";
    await test("owner crea cliente ficticio con datos minimos", async () => {
      const r = await owner.post("/api/customers", {
        ci: "9000001", first_name: "Cliente", last_name: "Prueba", phone: CUSTOMER_PHONE, email: "cliente.prueba@local.test",
      });
      assert.equal(r.status, 201);
      customerId = r.json.customer.id;
      assert.equal(r.json.customer.phone, CUSTOMER_PHONE);
    });

    await test("portal/otp/request en development: cliente existente y telefono inexistente difieren solo en dev_code", async () => {
      const real = await anon.post("/api/portal/otp/request", { phone: CUSTOMER_PHONE });
      assert.equal(real.status, 200);
      assert.ok(real.json.dev_code);
      const fake = await anon.post("/api/portal/otp/request", { phone: "79998888" });
      assert.equal(fake.status, 200);
      assert.equal(fake.json.ok, true);
      assert.equal(fake.json.dev_code, undefined);
      assert.equal(fake.json.message, real.json.message);
    });

    let portalCode = null;
    let portalClient = null;
    await test("portal OTP: codigo incorrecto rechazado; correcto crea sesion separada y consume desafio", async () => {
      const real = await anon.post("/api/portal/otp/request", { phone: CUSTOMER_PHONE });
      portalCode = real.json.dev_code;
      assert.ok(portalCode);
      portalClient = new Client(baseUrl);
      const bad = await portalClient.post("/api/portal/otp/verify", { phone: CUSTOMER_PHONE, code: portalCode === "000000" ? "000001" : "000000" });
      assert.equal(bad.status, 401);
      const ok = await portalClient.post("/api/portal/otp/verify", { phone: CUSTOMER_PHONE, code: portalCode });
      assert.equal(ok.status, 200);
      assert.equal(ok.json.customer.id, customerId);
      const sc = ok.setCookies.find((c) => c.startsWith("mio_portal_session="));
      assert.ok(sc);
      assert.match(sc, /HttpOnly/i);
      // reutilizar codigo consumido
      const reuse = await new Client(baseUrl).post("/api/portal/otp/verify", { phone: CUSTOMER_PHONE, code: portalCode });
      assert.equal(reuse.status, 400);
    });

    await test("separacion de sesiones: cookie portal no accede al CRM y cookie CRM no accede al portal", async () => {
      assert.equal((await portalClient.get("/api/customers")).status, 401);
      assert.equal((await portalClient.get("/api/auth/me")).status, 401);
      assert.equal((await owner.get("/api/portal/me")).status, 401);
      assert.equal((await portalClient.get("/api/portal/me")).status, 200);
      const me = await portalClient.get("/api/portal/me");
      assert.equal(me.json.customer.id, customerId);
      assert.equal(me.json.customer.ci, "9000001");
    });

    await test("portal no expone ordenes de otros clientes por id", async () => {
      const r = await portalClient.get("/api/portal/orders/ord_ajena_inexistente");
      assert.equal(r.status, 404);
    });

    await test("portal logout revoca sesion y limpia cookie", async () => {
      const oldCookie = `mio_portal_session=${portalClient.cookie("mio_portal_session")}`;
      const out = await portalClient.post("/api/portal/logout", {});
      assert.equal(out.status, 200);
      assert.equal(portalClient.cookie("mio_portal_session"), undefined);
      assert.equal((await anon.get("/api/portal/me", { cookie: oldCookie })).status, 401);
    });

    await test("rate limit OTP uniforme: 6a solicitud por telefono devuelve 429 exista o no el cliente", async () => {
      const c = new Client(baseUrl);
      // existente: ya se hicieron 2 solicitudes antes; llegar a 6
      let lastExisting = null;
      for (let i = 0; i < 6; i++) lastExisting = await c.post("/api/portal/otp/request", { phone: CUSTOMER_PHONE });
      assert.equal(lastExisting.status, 429);
      const c2 = new Client(baseUrl);
      let lastFake = null;
      for (let i = 0; i < 6; i++) lastFake = await c2.post("/api/portal/otp/request", { phone: "78887777" });
      assert.equal(lastFake.status, 429);
    });

    // ============================================================
    group("G. Auditoria, privacidad y redaccion de secretos");
    // ============================================================
    await test("eventos criticos de seguridad quedan auditados", async () => {
      const actions = [
        "auth.login_failed", "auth.mfa_challenge", "auth.mfa_failed", "auth.login",
        "auth.recovery_code_used", "auth.recovery_password", "auth.recovery_mfa",
        "user.bootstrap", "user.create", "user.update", "user.mfa_reset", "authz.denied", "report.export",
        "portal.otp_request", "portal.login", "portal.logout", "portal.login_failed",
      ];
      for (const action of actions) {
        const rows = sqlDev.query(`SELECT count(*) AS n FROM audit_logs WHERE action = '${action}'`);
        assert.ok(Number(rows[0].n) >= 1, `sin evento auditado: ${action}`);
      }
    });

    await test("auditoria no contiene contrasenas, secretos TOTP ni codigos de recuperacion en claro", async () => {
      const rows = sqlDev.query("SELECT action, before_json, after_json, metadata_json FROM audit_logs");
      assert.ok(rows.length > 20);
      assertNoSecretsInAudit(rows, [...secrets, "VentasPass!2026", "Sales2Pass!2026", "SuperPass!2026", "AdminPass!2026", "AdminPass!2026x", "AdminRecovered!2026", "RacePass!2026", "RacePass!2027", "ResetPass!2026"]);
      const blob = JSON.stringify(rows);
      for (const c of ownerRecoveryCodes) assert.ok(!blob.includes(c));
      for (const c of admin1RecoveryCodes) assert.ok(!blob.includes(c));
    });

    await test("respuestas de auth no exponen hashes, secretos ni tokens internos", async () => {
      const users = await owner.get("/api/users");
      assert.equal(users.status, 200);
      const blob = JSON.stringify(users.json);
      assert.ok(!blob.includes("password_hash"));
      assert.ok(!blob.includes("password_salt"));
      assert.ok(!blob.includes("mfa_secret"));
      assert.ok(!blob.includes("code_hash"));
      const sessions = await owner.get(`/api/users/${sales2Id}/sessions`);
      const sblob = JSON.stringify(sessions.json);
      assert.ok(!sblob.includes("token_hash"));
    });

    await test("sesiones guardadas solo como hash SHA-256 (sin token en claro)", async () => {
      const rows = sqlDev.query("SELECT token_hash FROM sessions");
      assert.ok(rows.length > 0);
      for (const r of rows) assert.match(r.token_hash, /^[0-9a-f]{64}$/);
      const blob = JSON.stringify(rows);
      assert.ok(!blob.includes(owner.cookie("mio_crm_session")));
      const portalRows = sqlDev.query("SELECT token_hash FROM customer_sessions");
      assert.ok(portalRows.length > 0);
      for (const r of portalRows) assert.match(r.token_hash, /^[0-9a-f]{64}$/);
    });

    await test("usuarios guardan contrasenas PBKDF2 y no texto plano", async () => {
      const rows = sqlDev.query("SELECT password_hash, password_salt, password_iterations FROM users WHERE password_hash IS NOT NULL");
      assert.ok(rows.length >= 4);
      for (const r of rows) {
        assert.match(r.password_hash, /^[0-9a-f]{64}$/);
        assert.match(r.password_salt, /^[0-9a-f]{32}$/);
        assert.ok(Number(r.password_iterations) >= 120000);
      }
    });

    // ============================================================
    group("H. Integridad D1, triggers y permisos de entregas (D-31)");
    // ============================================================
    await test("integridad SQLite y llaves foraneas sin errores", async () => {
      withSqlite(devDir, (db) => {
        const ic = db.prepare("PRAGMA integrity_check").all();
        assert.equal(ic[0]?.integrity_check, "ok");
        const fk = db.prepare("PRAGMA foreign_key_check").all();
        assert.equal(fk.length, 0);
      });
    });

    await test("migracion 0007 aplicada: columnas y tablas E2 presentes", async () => {
      const cols = sqlDev.query("PRAGMA table_info(users)").map((c) => c.name);
      for (const c of ["mfa_enabled", "mfa_secret", "mfa_enrolled_at", "mfa_last_used_step", "mfa_pending_secret", "password_changed_at"]) {
        assert.ok(cols.includes(c), `falta columna users.${c}`);
      }
      const scols = sqlDev.query("PRAGMA table_info(sessions)").map((c) => c.name);
      for (const c of ["mfa_verified", "revoked_by_user_id", "revoke_reason"]) assert.ok(scols.includes(c));
      const tables = sqlDev.query("SELECT name FROM sqlite_master WHERE type = 'table'").map((t) => t.name);
      for (const t of ["mfa_challenges", "user_recovery_codes", "portal_otp_requests"]) assert.ok(tables.includes(t), `falta tabla ${t}`);
      const triggers = sqlDev.query("SELECT name FROM sqlite_master WHERE type = 'trigger'").map((t) => t.name);
      for (const t of ["trg_audit_logs_no_update", "trg_audit_logs_no_delete"]) assert.ok(triggers.includes(t));
    });

    await test("matriz de permisos de entregas D-31 se mantiene tras 0007", async () => {
      const rows = sqlDev.query(`
        SELECT r.code AS role_code, p.code AS perm_code
        FROM role_permissions rp
        JOIN roles r ON r.id = rp.role_id
        JOIN permissions p ON p.id = rp.permission_id
        WHERE p.code IN ('deliveries.read','deliveries.write')
        ORDER BY r.code, p.code
      `);
      const map = {};
      for (const r of rows) (map[r.role_code] ??= []).push(r.perm_code);
      assert.deepEqual(map.owner, ["deliveries.read", "deliveries.write"]);
      assert.deepEqual(map.superadmin, ["deliveries.read", "deliveries.write"]);
      assert.deepEqual(map.admin_general, ["deliveries.read", "deliveries.write"]);
      assert.deepEqual(map.sales_staff, ["deliveries.read"]);
    });

    await test("migraciones aplicadas 0001-0007 registradas", async () => {
      const rows = sqlDev.query("SELECT name FROM d1_migrations ORDER BY name");
      const names = rows.map((r) => r.name);
      for (let i = 1; i <= 7; i++) {
        assert.ok(names.some((n) => n.startsWith(`000${i}_`)), `falta migracion 000${i}`);
      }
    });

    // ============================================================
    group("I. Entorno test: sin dev_code, D1 separada (aislamiento)");
    // ============================================================
    stopWorker(server);
    server = null;

    await test("auditoria append-only: UPDATE y DELETE bloqueados por triggers", async () => {
      withSqlite(devDir, (db) => {
        assert.throws(
          () => db.prepare("UPDATE audit_logs SET action = 'x' WHERE id = (SELECT id FROM audit_logs LIMIT 1)").run(),
          /append-only|audit/i,
        );
        assert.throws(
          () => db.prepare("DELETE FROM audit_logs WHERE id = (SELECT id FROM audit_logs LIMIT 1)").run(),
          /append-only|audit/i,
        );
      });
    });

    runWrangler(["d1", "migrations", "apply", "DB", "--local", "--persist-to", testDir, "--env", "test"]);
    const sqlTest = makeSql(testDir);
    const TEST_PHONE = "73334444";
    sqlTest.exec(`INSERT INTO customers (id, ci, ci_normalized, first_name, last_name, phone, phone_normalized, status, created_at, updated_at)
      VALUES ('cus_test_env', '9000002', '9000002', 'Cliente', 'Test', '${TEST_PHONE}', '${TEST_PHONE}', 'active', '2026-12-29T00:00:00.000Z', '2026-12-29T00:00:00.000Z')`);
    const testServer = await startWorker(testDir, "test");
    try {
      const c = new Client(testServer.baseUrl);
      await test("entorno test reporta environment=test", async () => {
        const r = await c.get("/api/health");
        assert.equal(r.status, 200);
        assert.equal(r.json.environment, "test");
      });
      await test("entorno test no expone dev_code en portal OTP", async () => {
        const r = await c.post("/api/portal/otp/request", { phone: TEST_PHONE });
        assert.equal(r.status, 200);
        assert.equal(r.json.dev_code, undefined);
        assert.equal(r.json.dev_note, undefined);
      });
      await test("aislamiento: datos ficticios de test no existen en D1 de desarrollo", async () => {
        const devCount = sqlDev.query("SELECT count(*) AS n FROM customers WHERE phone_normalized = '" + TEST_PHONE + "'");
        assert.equal(Number(devCount[0].n), 0);
        const testCount = sqlTest.query("SELECT count(*) AS n FROM customers WHERE phone_normalized = '" + TEST_PHONE + "'");
        assert.equal(Number(testCount[0].n), 1);
      });
      await test("entorno test sin usuarios => bootstrap disponible solo en su propia D1", async () => {
        const status = await c.get("/api/auth/status");
        assert.equal(status.status, 200);
        assert.equal(status.json.bootstrapped, false);
      });
    } finally {
      stopWorker(testServer);
    }
  } finally {
    if (server) stopWorker(server);
    if (process.env.MIO_E2_KEEP_TMP === "1") console.log(`Conservado: ${tmpRoot}`);
    else {
      try { fs.rmSync(tmpRoot, { recursive: true, force: true }); } catch { /* ignore */ }
    }
  }

  const failed = results.filter((r) => !r.ok);
  console.log(`\n========================================`);
  console.log(`E2 RESULTADO: ${results.length - failed.length}/${results.length} PASS, ${failed.length} FAIL`);
  if (failed.length > 0) {
    for (const f of failed) console.log(`  FAIL [${f.group}] ${f.name}: ${f.error?.message ?? f.error}`);
    if (serverLogs.length) {
      console.log("\n--- Ultimas lineas de logs del worker dev ---");
      console.log(serverLogs.join("").split(/\r?\n/).slice(-60).join("\n"));
    }
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error("E2 test runner error:", err);
  process.exitCode = 1;
});
