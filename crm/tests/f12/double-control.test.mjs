// F1.2-RBAC-IMPL-01 - Pruebas aisladas de aprobacion previa y doble control.
// D1 temporal local (--persist-to), datos ficticios, sin recursos remotos.
// Cubre las pruebas obligatorias 1-22; 23 (E2) y 24 (E3) se ejecutan aparte.
// Uso: node crm/tests/f12/double-control.test.mjs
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

class Client {
  constructor(baseUrl) {
    this.baseUrl = baseUrl;
    this.cookies = new Map();
  }
  cookieHeader() {
    return [...this.cookies.entries()].map(([k, v]) => `${k}=${v}`).join("; ");
  }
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
  del(p, o) { return this.req("DELETE", p, o); }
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
    file,
    query(sql, ...params) {
      return withDb((db) => db.prepare(sql).all(...params));
    },
    exec(sql, ...params) {
      return withDb((db) => db.prepare(sql).run(...params));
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

async function startWorker(persistDir) {
  const port = await getFreePort();
  const args = ["dev", "--local", "--persist-to", persistDir, "--port", String(port), "--ip", "127.0.0.1"];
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

function parseJson(value) {
  if (value === null || value === undefined) return null;
  try { return JSON.parse(value); } catch { return null; }
}

async function main() {
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), "mio-crm-f12-"));
  const devDir = path.join(tmpRoot, "dev");
  let server = null;
  let serverLogs = [];
  const secrets = [];

  try {
    console.log(`D1 temporal aislada: ${tmpRoot}`);
    runWrangler(["d1", "migrations", "apply", "DB", "--local", "--persist-to", devDir]);
    const sql = makeSql(devDir);

    server = await startWorker(devDir);
    serverLogs = server.logs;
    const baseUrl = server.baseUrl;
    const anon = new Client(baseUrl);
    const owner = new Client(baseUrl);
    const exec = new Client(baseUrl);
    const superAdmin = new Client(baseUrl);
    const sales = new Client(baseUrl);

    const state = {
      ownerId: null,
      execId: null,
      superId: null,
      salesId: null,
      productId: null,
      variantId: null,
    };

    async function newUser(client, { first_name, last_name, phone, email, password, role_code }) {
      const u = await owner.post("/api/users", { first_name, last_name, phone, email, password, role_code, status: "active" });
      assert.equal(u.status, 201, `crear usuario ${role_code}: ${u.text}`);
      const id = u.json.id;
      const l = await client.post("/api/auth/login", { identifier: email, password });
      assert.equal(l.status, 200, `login ${email}: ${l.text}`);
      const nextPass = `${password}X`;
      secrets.push(password, nextPass);
      const ch = await client.post("/api/auth/change-password", { current_password: password, new_password: nextPass });
      assert.equal(ch.status, 200, `change-password ${email}: ${ch.text}`);
      if (["owner", "superadmin", "admin_general"].includes(role_code)) {
        const setup = await client.post("/api/auth/mfa/setup", {});
        assert.equal(setup.status, 200, `mfa setup ${email}: ${setup.text}`);
        secrets.push(setup.json.secret);
        const en = await client.post("/api/auth/mfa/enable", { code: totp(setup.json.secret, 0) });
        assert.equal(en.status, 200, `mfa enable ${email}: ${en.text}`);
        if (Array.isArray(en.json.recovery_codes)) secrets.push(...en.json.recovery_codes);
      }
      return id;
    }

    async function createRequest(client, body) {
      return client.post("/api/approvals/requests", body);
    }
    async function approve(client, id, reason = "Aprobado propietario") {
      return client.post(`/api/approvals/requests/${id}/approve`, { reason });
    }
    async function reject(client, id, reason = "Rechazado propietario") {
      return client.post(`/api/approvals/requests/${id}/reject`, { reason });
    }
    async function execute(client, id, body = {}) {
      return client.post(`/api/approvals/requests/${id}/execute`, body);
    }
    async function cancel(client, id, reason = "Cancelada") {
      return client.post(`/api/approvals/requests/${id}/cancel`, { reason });
    }
    function count(table, where = "", ...params) {
      return Number(sql.query(`SELECT count(*) AS n FROM ${table}${where ? ` WHERE ${where}` : ""}`, ...params)[0].n);
    }
    function productRow(id) {
      return sql.query("SELECT * FROM products WHERE id = ?", id)[0];
    }
    function variantRow(id) {
      return sql.query("SELECT * FROM product_variants WHERE id = ?", id)[0];
    }
    function requestRow(id) {
      return sql.query("SELECT * FROM approval_requests WHERE id = ?", id)[0];
    }

    group("A. Preparacion aislada (owner, ejecutor, superadmin, ventas)");

    let ownerSecret = null;
    await test("bootstrap owner activo con MFA verificada", async () => {
      const OWNER_PASS = "OwnerF12!2026";
      secrets.push(OWNER_PASS);
      const r = await owner.post("/api/auth/bootstrap", {
        first_name: "Owner", last_name: "F12", phone: "70002001", email: "owner.f12@local.test", password: OWNER_PASS,
      });
      assert.equal(r.status, 201);
      state.ownerId = r.json.user.id;
      const setup = await owner.post("/api/auth/mfa/setup", {});
      assert.equal(setup.status, 200);
      ownerSecret = setup.json.secret;
      secrets.push(ownerSecret);
      const en = await owner.post("/api/auth/mfa/enable", { code: totp(ownerSecret, 0) });
      assert.equal(en.status, 200);
      assert.equal(en.json.mfa_enabled, true);
      if (Array.isArray(en.json.recovery_codes)) secrets.push(...en.json.recovery_codes);
    });

    await test("owner crea ejecutor admin_general, superadmin y sales_staff", async () => {
      state.execId = await newUser(exec, {
        first_name: "Admin", last_name: "Ejecutor", phone: "70002002", email: "admin.f12@local.test",
        password: "AdminF12!2026", role_code: "admin_general",
      });
      state.superId = await newUser(superAdmin, {
        first_name: "Super", last_name: "F12", phone: "70002003", email: "super.f12@local.test",
        password: "SuperF12!2026", role_code: "superadmin",
      });
      state.salesId = await newUser(sales, {
        first_name: "Ventas", last_name: "F12", phone: "70002004", email: "sales.f12@local.test",
        password: "SalesF12!2026", role_code: "sales_staff",
      });
      assert.ok(state.execId && state.superId && state.salesId);
    });

    group("B. Pruebas obligatorias 1-9: autorizacion, aprobacion y ejecucion");

    await test("1. usuario sin autenticacion no accede al flujo (401) sin mutaciones", async () => {
      const beforeReq = count("approval_requests");
      assert.equal((await anon.get("/api/approvals/requests")).status, 401);
      assert.equal((await anon.post("/api/approvals/requests", { operation_type: "product.create", payload: {}, reason: "x" })).status, 401);
      assert.equal((await anon.post("/api/approvals/requests/apr_x/approve", { reason: "x" })).status, 401);
      assert.equal((await anon.post("/api/approvals/requests/apr_x/reject", { reason: "x" })).status, 401);
      assert.equal((await anon.post("/api/approvals/requests/apr_x/execute", {})).status, 401);
      assert.equal((await anon.post("/api/approvals/requests/apr_x/cancel", { reason: "x" })).status, 401);
      assert.equal((await anon.post("/api/products", { name: "X", price_bob: 1, category_code: "ropa_nueva" })).status, 401);
      assert.equal(count("approval_requests"), beforeReq);
      assert.equal(count("approval_decisions"), 0);
      assert.equal(count("approval_executions"), 0);
    });

    await test("2. usuario sin products.write no crea ni ejecuta solicitudes; escritura 403", async () => {
      const before = { req: count("approval_requests"), prod: count("products"), sources: count("approval_executions") };
      const created = await createRequest(sales, {
        operation_type: "product.create",
        payload: { category_code: "ropa_nueva", name: "Ventas no puede", price_bob: 10 },
        reason: "Sin permiso",
      });
      assert.equal(created.status, 403);
      const list = await sales.get("/api/approvals/requests");
      assert.equal(list.status, 200);
      assert.equal((await sales.post("/api/products", { name: "X", price_bob: 1, category_code: "ropa_nueva" })).status, 403);
      assert.equal((await execute(sales, "apr_inexistente")).status, 403);
      assert.equal((await sales.patch("/api/products/prd_x", { name: "X" })).status, 403);
      assert.equal(count("approval_requests"), before.req);
      assert.equal(count("products"), before.prod);
      assert.equal(count("approval_executions"), before.sources);
    });

    let baseApprovedId = null;
    await test("3. aprobacion por owner activo con MFA verificada; decision y auditoria registradas", async () => {
      const created = await createRequest(exec, {
        operation_type: "product.create",
        payload: {
          category_code: "ropa_nueva",
          name: "Producto F12 Base",
          sku: "F12-BASE-001",
          description: "Producto ficticio F12",
          price_bob: 120,
          cost_bob: 70,
          variants: [{ size_label: "4", color: "Rojo", variant_code: "V-BASE", min_stock: 2 }],
        },
        reason: "Alta inicial F12",
      });
      assert.equal(created.status, 201, created.text);
      baseApprovedId = created.json.request.id;
      assert.equal(created.json.request.status, "pending");
      assert.ok(created.json.request.payload_hash?.length === 64);

      // Sin aprobar no se ejecuta.
      assert.equal((await execute(exec, baseApprovedId)).status, 409);
      assert.equal(count("products"), 0);

      const ap = await approve(owner, baseApprovedId, "Aprobado por propietario");
      assert.equal(ap.status, 200, ap.text);
      assert.equal(ap.json.request.status, "approved");
      assert.equal(ap.json.request.decision.decision, "approved");
      assert.equal(ap.json.request.decision.actor_user_id, state.ownerId);
      assert.equal(ap.json.request.decision.reason, "Aprobado por propietario");
      assert.ok(ap.json.request.decision.decided_at);

      const row = requestRow(baseApprovedId);
      assert.equal(row.status, "approved");
      assert.equal(count("approval_decisions", "request_id = ? AND decision = 'approved' AND actor_user_id = ?", baseApprovedId, state.ownerId), 1);
      const auditRows = sql.query("SELECT * FROM audit_logs WHERE action = 'approval.request' AND request_id = ? AND entity_id = ?", baseApprovedId, baseApprovedId);
      assert.equal(auditRows.length, 1);
      const auditAp = sql.query("SELECT * FROM audit_logs WHERE action = 'approval.approve' AND request_id = ? AND actor_user_id = ?", baseApprovedId, state.ownerId);
      assert.equal(auditAp.length, 1);
      assert.ok(JSON.parse(auditAp[0].after_json).reason === "Aprobado por propietario");
      assert.equal(JSON.parse(auditAp[0].metadata_json).request_id ?? JSON.parse(auditAp[0].metadata_json).operation_type, "product.create");
      // Aun no se ha mutado el catalogo.
      assert.equal(count("products"), 0);
      assert.equal(count("approval_executions"), 0);
    });

    await test("4. superadmin no puede aprobar ni rechazar (autoridad tecnica != comercial)", async () => {
      const req = await createRequest(exec, {
        operation_type: "product.create",
        payload: { category_code: "ropa_nueva", name: "Prueba superadmin", price_bob: 50 },
        reason: "Prueba superadmin",
      });
      assert.equal(req.status, 201);
      const id = req.json.request.id;
      const ap = await approve(superAdmin, id, "Intento superadmin");
      assert.equal(ap.status, 403);
      assert.equal(ap.json.code, "OWNER_APPROVAL_REQUIRED");
      const rj = await reject(superAdmin, id, "Intento superadmin");
      assert.equal(rj.status, 403);
      assert.equal(rj.json.code, "OWNER_APPROVAL_REQUIRED");
      assert.equal(requestRow(id).status, "pending");
      assert.equal(count("approval_decisions", "request_id = ?", id), 0);
      assert.equal(count("audit_logs", "action = 'approval.denied' AND entity_id = ? AND actor_user_id = ?", id, state.superId), 2);
      await cancel(exec, id, "Limpieza prueba 4");
    });

    await test("5. admin_general no puede aprobar ni rechazar", async () => {
      const req = await createRequest(exec, {
        operation_type: "product.create",
        payload: { category_code: "ropa_nueva", name: "Prueba admin general", price_bob: 50 },
        reason: "Prueba admin general",
      });
      assert.equal(req.status, 201);
      const id = req.json.request.id;
      const ap = await approve(exec, id, "Intento admin");
      assert.equal(ap.status, 403);
      assert.equal(ap.json.code, "OWNER_APPROVAL_REQUIRED");
      const rj = await reject(exec, id, "Intento admin");
      assert.equal(rj.status, 403);
      assert.equal(requestRow(id).status, "pending");
      assert.equal(count("approval_decisions", "request_id = ?", id), 0);
      await cancel(exec, id, "Limpieza prueba 5");
    });

    await test("6. sales_staff no puede aprobar ni rechazar", async () => {
      const req = await createRequest(exec, {
        operation_type: "product.create",
        payload: { category_code: "ropa_nueva", name: "Prueba ventas", price_bob: 50 },
        reason: "Prueba ventas",
      });
      assert.equal(req.status, 201);
      const id = req.json.request.id;
      const ap = await approve(sales, id, "Intento ventas");
      assert.equal(ap.status, 403);
      const rj = await reject(sales, id, "Intento ventas");
      assert.equal(rj.status, 403);
      assert.equal(requestRow(id).status, "pending");
      assert.equal(count("approval_decisions", "request_id = ?", id), 0);
      await cancel(exec, id, "Limpieza prueba 6");
    });

    await test("7. el aprobador no puede ejecutar su propia aprobacion (autoejecucion rechazada)", async () => {
      const before = count("products");
      const r = await execute(owner, baseApprovedId);
      assert.equal(r.status, 403);
      assert.equal(r.json.code, "SELF_EXECUTION_FORBIDDEN");
      assert.equal(requestRow(baseApprovedId).status, "approved");
      assert.equal(count("products"), before);
      assert.equal(count("approval_executions", "request_id = ?", baseApprovedId), 0);
      assert.equal(count("audit_logs", "action = 'approval.execute' AND request_id = ?", baseApprovedId), 0);
    });

    await test("8. ejecucion por usuario autorizado (products.write) distinto del aprobador; 1 sola ejecucion", async () => {
      const r = await execute(exec, baseApprovedId);
      assert.equal(r.status, 200, r.text);
      assert.equal(r.json.request.status, "executed");
      assert.equal(r.json.request.execution.approver_user_id, state.ownerId);
      assert.equal(r.json.request.execution.executed_by_user_id, state.execId);
      assert.notEqual(r.json.request.execution.approver_user_id, r.json.request.execution.executed_by_user_id);
      const productId = r.json.result.entity_id;
      assert.match(productId, /^prd_/);
      state.productId = productId;
      const product = productRow(productId);
      assert.equal(product.name, "Producto F12 Base");
      assert.equal(Number(product.price_bob), 120);
      assert.equal(Number(product.cost_bob), 70);
      assert.equal(product.status, "active");
      const variants = sql.query("SELECT * FROM product_variants WHERE product_id = ?", productId);
      assert.equal(variants.length, 1);
      assert.equal(variants[0].variant_code, "V-BASE");
      assert.equal(Number(variants[0].stock_qty), 0);
      assert.equal(Number(variants[0].min_stock), 2);
      assert.equal(Number(variants[0].active), 1);
      state.variantId = variants[0].id;
      const exRows = sql.query("SELECT * FROM approval_executions WHERE request_id = ?", baseApprovedId);
      assert.equal(exRows.length, 1);
      assert.equal(exRows[0].approver_user_id, state.ownerId);
      assert.equal(exRows[0].executed_by_user_id, state.execId);
      assert.equal(exRows[0].result, "success");
      assert.equal(exRows[0].result_entity_id, productId);
      assert.equal(count("audit_logs", "action = 'approval.execute' AND request_id = ?", baseApprovedId), 1);
      assert.equal(count("audit_logs", "action = 'product.create' AND entity_id = ?", productId), 1);
    });

    await test("9. solicitud sin segundo usuario disponible permanece aprobada sin ejecutarse ni mutar", async () => {
      const req = await createRequest(owner, {
        operation_type: "product.update",
        target_id: state.productId,
        payload: { price_bob: 140 },
        reason: "Sin segundo usuario disponible",
      });
      assert.equal(req.status, 201);
      const id = req.json.request.id;
      const ap = await approve(owner, id, "Aprobado por owner");
      assert.equal(ap.status, 200);
      // El aprobador no puede ejecutar; ventas no tiene products.write.
      assert.equal((await execute(owner, id)).status, 403);
      assert.equal((await execute(sales, id)).status, 403);
      assert.equal(requestRow(id).status, "approved");
      assert.equal(Number(productRow(state.productId).price_bob), 120);
      assert.equal(count("approval_executions", "request_id = ?", id), 0);
      assert.equal(count("audit_logs", "action = 'approval.execute' AND request_id = ?", id), 0);
    });

    group("C. Pruebas obligatorias 10-13: cambios ordinarios, bloqueo directo, altas y stock");

    await test("10. cambios ordinarios siguen funcionando directamente con products.write", async () => {
      const beforeReq = count("approval_requests");
      const p = await owner.patch(`/api/products/${state.productId}`, { name: "Producto F12 Base Editado", description: "Desc editada" });
      assert.equal(p.status, 200, p.text);
      assert.equal(p.json.product.name, "Producto F12 Base Editado");
      const v = await owner.patch(`/api/variants/${state.variantId}`, { color: "Azul", size_label: "6" });
      assert.equal(v.status, 200, v.text);
      assert.equal(v.json.variant.color, "Azul");
      assert.equal(v.json.variant.size_label, "6");
      const img = await owner.post(`/api/products/${state.productId}/images`, { url: "https://example.test/f12.jpg" });
      assert.equal(img.status, 201, img.text);
      assert.equal(Number(productRow(state.productId).price_bob), 120);
      assert.equal(Number(variantRow(state.variantId).min_stock), 2);
      assert.equal(Number(variantRow(state.variantId).active), 1);
      assert.equal(count("approval_requests"), beforeReq);
      assert.ok(count("audit_logs", "action = 'product.update' AND entity_id = ? AND actor_user_id = ?", state.productId, state.ownerId) >= 1);
      assert.ok(count("audit_logs", "action = 'variant.update' AND entity_id = ? AND actor_user_id = ?", state.variantId, state.ownerId) >= 1);
      assert.ok(count("audit_logs", "action = 'product.image_add' AND entity_id = ?", state.productId) >= 1);
    });

    await test("11. intentos directos de precio/costo/estado/min_stock/active: 409 APPROVAL_REQUIRED sin mutar", async () => {
      const pBefore = productRow(state.productId);
      const vBefore = variantRow(state.variantId);
      const auditBefore = count("audit_logs", "action = 'product.update' AND entity_id = ?", state.productId);
      for (const body of [{ price_bob: 999 }, { cost_bob: 1 }, { status: "archived" }]) {
        const r = await owner.patch(`/api/products/${state.productId}`, body);
        assert.equal(r.status, 409, JSON.stringify(body));
        assert.equal(r.json.code, "APPROVAL_REQUIRED");
      }
      for (const body of [{ min_stock: 99 }, { active: false }]) {
        const r = await owner.patch(`/api/variants/${state.variantId}`, body);
        assert.equal(r.status, 409, JSON.stringify(body));
        assert.equal(r.json.code, "APPROVAL_REQUIRED");
      }
      const pAfter = productRow(state.productId);
      const vAfter = variantRow(state.variantId);
      assert.deepEqual(pAfter, pBefore);
      assert.deepEqual(vAfter, vBefore);
      assert.equal(Number(pAfter.price_bob), 120);
      assert.equal(Number(pAfter.cost_bob), 70);
      assert.equal(pAfter.status, "active");
      assert.equal(Number(vAfter.min_stock), 2);
      assert.equal(Number(vAfter.active), 1);
      assert.equal(count("audit_logs", "action = 'product.update' AND entity_id = ?", state.productId), auditBefore);
    });

    await test("12. creacion directa de productos y variantes sin aprobacion: 409 APPROVAL_REQUIRED sin mutar", async () => {
      const before = { p: count("products"), v: count("product_variants"), r: count("approval_requests") };
      const p = await owner.post("/api/products", { category_code: "ropa_nueva", name: "Directo F12", price_bob: 10 });
      assert.equal(p.status, 409);
      assert.equal(p.json.code, "APPROVAL_REQUIRED");
      const v = await owner.post(`/api/products/${state.productId}/variants`, { size_label: "8", variant_code: "8-DIR" });
      assert.equal(v.status, 409);
      assert.equal(v.json.code, "APPROVAL_REQUIRED");
      assert.equal(count("products"), before.p);
      assert.equal(count("product_variants"), before.v);
      assert.equal(count("approval_requests"), before.r);
      // Ejecutar una solicitud no aprobada (rechazada) tampoco es posible.
      const req = await createRequest(owner, {
        operation_type: "product.create",
        payload: { category_code: "ropa_nueva", name: "Rechazada F12", price_bob: 10 },
        reason: "Para rechazo",
      });
      assert.equal(req.status, 201);
      const id = req.json.request.id;
      const rj = await reject(owner, id, "Rechazo control");
      assert.equal(rj.status, 200);
      const ex = await execute(exec, id);
      assert.equal(ex.status, 409);
      assert.equal(ex.json.code, "APPROVAL_NOT_APPROVED");
      assert.equal(count("products"), before.p);
      assert.equal(count("products", "name = 'Rechazada F12'"), 0);
      assert.equal(count("approval_executions", "request_id = ?", id), 0);
    });

    await test("13. stock inicial fuera de la aprobacion comercial; separacion inventory.write", async () => {
      const beforeReq = count("approval_requests");
      const badProduct = await createRequest(exec, {
        operation_type: "product.create",
        payload: {
          category_code: "ropa_nueva", name: "Con stock inicial", price_bob: 10,
          variants: [{ size_label: "4", variant_code: "STK-4", stock_qty: 5, min_stock: 1 }],
        },
        reason: "Stock no permitido",
      });
      assert.equal(badProduct.status, 400);
      assert.equal(badProduct.json.code, "STOCK_REQUIRES_INVENTORY");
      const badVariant = await createRequest(exec, {
        operation_type: "variant.create",
        target_id: state.productId,
        payload: { size_label: "8", variant_code: "STK-8", stock_qty: 3 },
        reason: "Stock no permitido",
      });
      assert.equal(badVariant.status, 400);
      assert.equal(badVariant.json.code, "STOCK_REQUIRES_INVENTORY");
      assert.equal(count("approval_requests"), beforeReq);
      // La creacion ejecutada por aprobacion no otorga stock ni movimientos.
      assert.equal(Number(variantRow(state.variantId).stock_qty), 0);
      assert.equal(count("inventory_movements", "variant_id = ?", state.variantId), 0);
      // Stock inicial solo por circuito de inventario con inventory.write.
      const denied = await sales.post(`/api/variants/${state.variantId}/movements`, {
        movement_type: "IN", quantity: 5, reason: "Stock inicial",
      });
      assert.equal(denied.status, 403);
      assert.equal(Number(variantRow(state.variantId).stock_qty), 0);
      const beforeReq2 = count("approval_requests");
      const mov = await exec.post(`/api/variants/${state.variantId}/movements`, {
        movement_type: "IN", quantity: 5, reason: "Stock inicial",
      });
      assert.equal(mov.status, 201, mov.text);
      assert.equal(Number(variantRow(state.variantId).stock_qty), 5);
      assert.equal(count("inventory_movements", "variant_id = ?", state.variantId), 1);
      assert.equal(count("approval_requests"), beforeReq2);
    });

    group("D. Pruebas obligatorias 14-22: integridad, concurrencia, auditoria y atomicidad");

    let executedPriceRequestId = null;
    await test("14. alteracion del payload tras aprobar: se ignora payload cliente y se detecta tamper persistido", async () => {
      // (a) Payload nuevo enviado al ejecutar es ignorado; se usa el persistido aprobado.
      const req1 = await createRequest(exec, {
        operation_type: "product.update", target_id: state.productId,
        payload: { price_bob: 200 }, reason: "Precio 200",
      });
      assert.equal(req1.status, 201);
      const id1 = req1.json.request.id;
      assert.equal((await approve(owner, id1, "Aprobado 200")).status, 200);
      const ex1 = await execute(exec, id1, { payload: { price_bob: 999 }, price_bob: 999 });
      assert.equal(ex1.status, 200, ex1.text);
      assert.equal(Number(productRow(state.productId).price_bob), 200);
      executedPriceRequestId = id1;

      // (b) Alteracion directa del payload persistido tras aprobar -> hash no coincide.
      const req2 = await createRequest(exec, {
        operation_type: "product.update", target_id: state.productId,
        payload: { price_bob: 300 }, reason: "Precio 300",
      });
      assert.equal(req2.status, 201);
      const id2 = req2.json.request.id;
      assert.equal((await approve(owner, id2, "Aprobado 300")).status, 200);
      const originalPayload = requestRow(id2).payload_json;
      const tampered = JSON.stringify({ ...JSON.parse(originalPayload), price_bob: 999 });
      sql.exec("DROP TRIGGER trg_approval_requests_immutable_core");
      try {
        sql.exec("UPDATE approval_requests SET payload_json = ? WHERE id = ?", tampered, id2);
      } finally {
        sql.exec(`CREATE TRIGGER trg_approval_requests_immutable_core
          BEFORE UPDATE OF id, operation_type, target_type, target_id, payload_json, payload_hash, before_json, before_hash, requested_by_user_id, requested_at, reason
          ON approval_requests
          BEGIN
            SELECT RAISE(ABORT, 'approval_requests core fields are immutable');
          END;`);
      }
      const ex2 = await execute(exec, id2);
      assert.equal(ex2.status, 409);
      assert.equal(ex2.json.code, "APPROVAL_TAMPERED");
      assert.equal(Number(productRow(state.productId).price_bob), 200);
      assert.equal(requestRow(id2).status, "approved");
      assert.equal(count("approval_executions", "request_id = ?", id2), 0);
      assert.equal(count("audit_logs", "action = 'approval.execute' AND request_id = ?", id2), 0);
    });

    await test("15. alteracion del objetivo tras aprobar: ejecucion bloqueada sin mutar", async () => {
      // Producto: cambio ordinario posterior invalida el estado aprobado.
      const req = await createRequest(exec, {
        operation_type: "product.update", target_id: state.productId,
        payload: { price_bob: 250 }, reason: "Precio 250",
      });
      assert.equal(req.status, 201);
      const id = req.json.request.id;
      assert.equal((await approve(owner, id, "Aprobado 250")).status, 200);
      const ordinary = await owner.patch(`/api/products/${state.productId}`, { name: "Cambio posterior F12" });
      assert.equal(ordinary.status, 200);
      const ex = await execute(exec, id);
      assert.equal(ex.status, 409);
      assert.equal(ex.json.code, "APPROVAL_OBJECT_CHANGED");
      assert.equal(Number(productRow(state.productId).price_bob), 200);
      assert.equal(productRow(state.productId).name, "Cambio posterior F12");
      assert.equal(requestRow(id).status, "approved");
      assert.equal(count("approval_executions", "request_id = ?", id), 0);
      assert.equal(count("audit_logs", "action = 'approval.execute' AND request_id = ?", id), 0);

      // Variante: cambio ordinario posterior (color) invalida min_stock aprobado.
      const reqV = await createRequest(exec, {
        operation_type: "variant.update", target_id: state.variantId,
        payload: { min_stock: 7 }, reason: "Minimo 7",
      });
      assert.equal(reqV.status, 201);
      const idV = reqV.json.request.id;
      assert.equal((await approve(owner, idV, "Aprobado minimo 7")).status, 200);
      assert.equal((await owner.patch(`/api/variants/${state.variantId}`, { color: "Verde" })).status, 200);
      const exV = await execute(exec, idV);
      assert.equal(exV.status, 409);
      assert.equal(exV.json.code, "APPROVAL_OBJECT_CHANGED");
      assert.equal(Number(variantRow(state.variantId).min_stock), 2);
      assert.equal(requestRow(idV).status, "approved");
      assert.equal(count("approval_executions", "request_id = ?", idV), 0);

      // Variante nueva sobre producto cuyo estado cambio tras aprobar.
      const reqC = await createRequest(exec, {
        operation_type: "variant.create", target_id: state.productId,
        payload: { size_label: "10", variant_code: "V-TARDE" }, reason: "Variante tardia",
      });
      assert.equal(reqC.status, 201);
      const idC = reqC.json.request.id;
      assert.equal((await approve(owner, idC, "Aprobada variante")).status, 200);
      assert.equal((await owner.patch(`/api/products/${state.productId}`, { description: "Cambio posterior 2" })).status, 200);
      const exC = await execute(exec, idC);
      assert.equal(exC.status, 409);
      assert.equal(exC.json.code, "APPROVAL_OBJECT_CHANGED");
      assert.equal(count("product_variants", "product_id = ? AND variant_code = 'V-TARDE'", state.productId), 0);
    });

    await test("16. reutilizacion de aprobacion: decision/ejecucion unicas; no se aprueba ni ejecuta dos veces", async () => {
      assert.ok(executedPriceRequestId);
      const pBefore = productRow(state.productId);
      assert.equal((await approve(owner, executedPriceRequestId, "Reintento")).status, 409);
      assert.equal((await reject(owner, executedPriceRequestId, "Reintento")).status, 409);
      assert.equal((await cancel(exec, executedPriceRequestId, "Reintento")).status, 409);
      const ex = await execute(exec, executedPriceRequestId);
      assert.equal(ex.status, 409);
      assert.equal(ex.json.code, "APPROVAL_ALREADY_EXECUTED");
      assert.deepEqual(productRow(state.productId), pBefore);
      assert.equal(count("approval_decisions", "request_id = ?", executedPriceRequestId), 1);
      assert.equal(count("approval_executions", "request_id = ?", executedPriceRequestId), 1);
      assert.equal(count("audit_logs", "action = 'approval.execute' AND request_id = ?", executedPriceRequestId), 1);
    });

    await test("17. reejecucion de solicitud ejecutada (alta): rechazada sin duplicar producto", async () => {
      const ex = await execute(exec, baseApprovedId);
      assert.equal(ex.status, 409);
      assert.equal(ex.json.code, "APPROVAL_ALREADY_EXECUTED");
      assert.equal(count("products", "sku = 'F12-BASE-001'"), 1);
      assert.equal(count("approval_executions", "request_id = ?", baseApprovedId), 1);
      assert.equal(count("audit_logs", "action = 'product.create' AND entity_id = ?", state.productId), 1);
      assert.equal(count("audit_logs", "action = 'approval.execute' AND request_id = ?", baseApprovedId), 1);
    });

    await test("18. cancelacion y rechazo: identidad, fecha, motivo, estados no reactivables", async () => {
      const priceBase = Number(productRow(state.productId).price_bob);
      // Cancelacion manual de pendiente (por solicitante) con motivo obligatorio.
      const r1 = await createRequest(exec, { operation_type: "product.update", target_id: state.productId, payload: { price_bob: 210 }, reason: "Cancelable" });
      assert.equal(r1.status, 201);
      const id1 = r1.json.request.id;
      const noReason = await exec.post(`/api/approvals/requests/${id1}/cancel`, {});
      assert.equal(noReason.status, 400);
      const c1 = await cancel(exec, id1, "Ya no aplica");
      assert.equal(c1.status, 200, c1.text);
      const row1 = requestRow(id1);
      assert.equal(row1.status, "cancelled");
      assert.equal(row1.cancelled_by_user_id, state.execId);
      assert.ok(row1.cancelled_at);
      assert.equal(row1.cancel_reason, "Ya no aplica");
      assert.equal(count("audit_logs", "action = 'approval.cancel' AND request_id = ?", id1), 1);
      assert.equal((await approve(owner, id1)).status, 409);
      assert.equal((await reject(owner, id1)).status, 409);
      assert.equal((await cancel(exec, id1, "Otra vez")).status, 409);
      assert.equal((await execute(exec, id1)).status, 409);
      assert.equal(Number(productRow(state.productId).price_bob), priceBase);

      // Cancelacion de aprobada por el solicitante.
      const r2 = await createRequest(owner, { operation_type: "product.update", target_id: state.productId, payload: { price_bob: 220 }, reason: "Se cancelara" });
      const id2 = r2.json.request.id;
      assert.equal((await approve(owner, id2, "Aprobada para cancelar")).status, 200);
      const c2 = await cancel(owner, id2, "Cancelada tras aprobar");
      assert.equal(c2.status, 200);
      assert.equal(requestRow(id2).status, "cancelled");
      assert.equal(requestRow(id2).cancelled_by_user_id, state.ownerId);
      assert.equal((await execute(exec, id2)).status, 409);
      assert.equal(count("approval_executions", "request_id = ?", id2), 0);

      // No solicitante ni owner no puede cancelar; owner si puede cancelar cualquiera.
      const r3 = await createRequest(exec, { operation_type: "product.update", target_id: state.productId, payload: { price_bob: 230 }, reason: "Cancelacion owner" });
      const id3 = r3.json.request.id;
      assert.equal((await cancel(sales, id3, "No autorizado")).status, 403);
      assert.equal(requestRow(id3).status, "pending");
      const c3 = await cancel(owner, id3, "Owner cancela");
      assert.equal(c3.status, 200);
      assert.equal(requestRow(id3).cancelled_by_user_id, state.ownerId);

      // Rechazo: registra decision 'rejected', motivo y auditoria; no reactivable.
      const r4 = await createRequest(owner, { operation_type: "product.update", target_id: state.productId, payload: { price_bob: 240 }, reason: "Para rechazar" });
      const id4 = r4.json.request.id;
      assert.equal((await reject(owner, id4, "Rechazada por politica")).status, 200);
      assert.equal(requestRow(id4).status, "rejected");
      const dec = sql.query("SELECT * FROM approval_decisions WHERE request_id = ?", id4);
      assert.equal(dec.length, 1);
      assert.equal(dec[0].decision, "rejected");
      assert.equal(dec[0].actor_user_id, state.ownerId);
      assert.equal(dec[0].reason, "Rechazada por politica");
      assert.equal(count("audit_logs", "action = 'approval.reject' AND request_id = ?", id4), 1);
      assert.equal((await approve(owner, id4, "Reintento")).status, 409);
      assert.equal((await execute(exec, id4)).status, 409);
      assert.equal((await cancel(owner, id4, "Reintento")).status, 409);
      assert.equal(Number(productRow(state.productId).price_bob), priceBase);

      // Aprobaciones concurrentes: solo una decision exitosa.
      const r5 = await createRequest(exec, { operation_type: "product.update", target_id: state.productId, payload: { price_bob: 250 }, reason: "Aprobacion concurrente" });
      const id5 = r5.json.request.id;
      const [a, b] = await Promise.all([approve(owner, id5, "A1"), approve(owner, id5, "A2")]);
      assert.deepEqual([a.status, b.status].sort(), [200, 409]);
      assert.equal(count("approval_decisions", "request_id = ?", id5), 1);
      assert.equal(count("audit_logs", "action = 'approval.approve' AND request_id = ?", id5), 1);
      await cancel(exec, id5, "Limpieza concurrencia");
    });

    await test("19. dos ejecuciones concurrentes: una sola exito, sin duplicados ni doble auditoria", async () => {
      const req = await createRequest(exec, {
        operation_type: "product.create",
        payload: { category_code: "ropa_nueva", name: "Carrera F12", sku: "F12-RACE-001", price_bob: 30 },
        reason: "Carrera ejecucion",
      });
      assert.equal(req.status, 201);
      const id = req.json.request.id;
      assert.equal((await approve(owner, id, "Aprobada carrera")).status, 200);
      const [e1, e2] = await Promise.all([execute(exec, id), execute(exec, id)]);
      assert.deepEqual([e1.status, e2.status].sort(), [200, 409]);
      assert.equal(requestRow(id).status, "executed");
      assert.equal(count("products", "sku = 'F12-RACE-001'"), 1);
      assert.equal(count("approval_executions", "request_id = ?", id), 1);
      assert.equal(count("audit_logs", "action = 'approval.execute' AND request_id = ?", id), 1);
      assert.equal(count("audit_logs", "action = 'product.create' AND entity_id IN (SELECT result_entity_id FROM approval_executions WHERE request_id = ?)", id), 1);
    });

    await test("20. fallo de auditoria: transicion y mutacion revertidas (fail-closed)", async () => {
      const req = await createRequest(exec, {
        operation_type: "product.update", target_id: state.productId,
        payload: { price_bob: 260 }, reason: "Fallo auditoria",
      });
      assert.equal(req.status, 201);
      const id = req.json.request.id;
      // Fallo de auditoria en aprobacion.
      sql.exec(`CREATE TRIGGER test_fail_audit_approve BEFORE INSERT ON audit_logs
        WHEN NEW.action = 'approval.approve' BEGIN SELECT RAISE(ABORT, 'forced audit failure approve'); END;`);
      try {
        const failedApprove = await approve(owner, id, "No debe persistir");
        assert.ok(failedApprove.status >= 400, `esperaba error, recibi ${failedApprove.status}`);
      } finally {
        sql.exec("DROP TRIGGER IF EXISTS test_fail_audit_approve");
      }
      assert.equal(requestRow(id).status, "pending");
      assert.equal(count("approval_decisions", "request_id = ?", id), 0);
      assert.equal(count("audit_logs", "action = 'approval.approve' AND request_id = ?", id), 0);
      // Sin el fallo, la aprobacion funciona.
      assert.equal((await approve(owner, id, "Aprobada tras recuperar")).status, 200);
      assert.equal(requestRow(id).status, "approved");

      // Fallo de auditoria en ejecucion: nada se aplica.
      const priceBefore = Number(productRow(state.productId).price_bob);
      sql.exec(`CREATE TRIGGER test_fail_audit_exec BEFORE INSERT ON audit_logs
        WHEN NEW.action = 'approval.execute' BEGIN SELECT RAISE(ABORT, 'forced audit failure execute'); END;`);
      try {
        const failedExec = await execute(exec, id);
        assert.ok(failedExec.status >= 400, `esperaba error, recibi ${failedExec.status}`);
      } finally {
        sql.exec("DROP TRIGGER IF EXISTS test_fail_audit_exec");
      }
      assert.equal(requestRow(id).status, "approved");
      assert.equal(Number(productRow(state.productId).price_bob), priceBefore);
      assert.equal(count("approval_executions", "request_id = ?", id), 0);
      assert.equal(count("audit_logs", "action = 'approval.execute' AND request_id = ?", id), 0);
      assert.equal(count("audit_logs", "action = 'product.update' AND request_id = ?", id), 0);
      // La solicitud sigue siendo ejecutable tras el rollback.
      const okExec = await execute(exec, id);
      assert.equal(okExec.status, 200, okExec.text);
      assert.equal(Number(productRow(state.productId).price_bob), 260);
      assert.equal(requestRow(id).status, "executed");
    });

    await test("21. atomicidad ante errores: fallo de mutacion o conflicto revierte todo el batch", async () => {
      // (a) Fallo de la mutacion (trigger en products) revierte estado y ejecucion.
      const req = await createRequest(exec, {
        operation_type: "product.create",
        payload: { category_code: "ropa_nueva", name: "Atomico Fallo", sku: "F12-ATOM-001", price_bob: 44 },
        reason: "Prueba atomicidad",
      });
      assert.equal(req.status, 201);
      const id = req.json.request.id;
      assert.equal((await approve(owner, id, "Aprobada atomicidad")).status, 200);
      sql.exec(`CREATE TRIGGER test_fail_product_insert BEFORE INSERT ON products
        WHEN NEW.name = 'Atomico Fallo' BEGIN SELECT RAISE(ABORT, 'forced mutation failure'); END;`);
      try {
        const failed = await execute(exec, id);
        assert.ok(failed.status >= 400, `esperaba error, recibi ${failed.status}`);
      } finally {
        sql.exec("DROP TRIGGER IF EXISTS test_fail_product_insert");
      }
      assert.equal(requestRow(id).status, "approved");
      assert.equal(count("approval_executions", "request_id = ?", id), 0);
      assert.equal(count("products", "sku = 'F12-ATOM-001'"), 0);
      assert.equal(count("audit_logs", "action = 'approval.execute' AND request_id = ?", id), 0);
      assert.equal(count("audit_logs", "action = 'product.create' AND request_id = ?", id), 0);
      const ok = await execute(exec, id);
      assert.equal(ok.status, 200, ok.text);
      assert.equal(count("products", "sku = 'F12-ATOM-001'"), 1);
      assert.equal(count("approval_executions", "request_id = ?", id), 1);
      assert.equal(count("audit_logs", "action = 'approval.execute' AND request_id = ?", id), 1);
      assert.equal(count("audit_logs", "action = 'product.create' AND request_id = ?", id), 1);

      // (b) Conflicto de SKU aparecido tras aprobar (carrera): no se aplica nada.
      const req2 = await createRequest(exec, {
        operation_type: "product.create",
        payload: { category_code: "ropa_nueva", name: "Atomico Carrera", sku: "F12-ATOM-002", price_bob: 55 },
        reason: "Prueba conflicto",
      });
      assert.equal(req2.status, 201);
      const id2 = req2.json.request.id;
      assert.equal((await approve(owner, id2, "Aprobada conflicto")).status, 200);
      const now = new Date().toISOString();
      sql.exec(
        `INSERT INTO products (id, category_id, sku, name, description, price_bob, cost_bob, status, created_at, updated_at)
         VALUES ('prd_atom_race', 'cat_ropa_nueva', 'F12-ATOM-002', 'Rival directo', NULL, 10, NULL, 'active', ?, ?)`,
        now, now,
      );
      const conflict = await execute(exec, id2);
      assert.equal(conflict.status, 409);
      assert.equal(conflict.json.code, "APPROVAL_CONFLICT");
      assert.equal(requestRow(id2).status, "approved");
      assert.equal(count("approval_executions", "request_id = ?", id2), 0);
      assert.equal(count("products", "sku = 'F12-ATOM-002'"), 1);
      assert.equal(count("products", "name = 'Atomico Carrera'"), 0);
      assert.equal(count("audit_logs", "action = 'approval.execute' AND request_id = ?", id2), 0);
    });

    await test("22. ausencia de secretos en auditoria, trazabilidad de /api/audit y append-only", async () => {
      // Cookies de sesion tambien son secretos.
      for (const c of [owner, exec, superAdmin, sales]) {
        for (const v of c.cookies.values()) secrets.push(v);
      }
      const allLogs = sql.query("SELECT action, before_json, after_json, metadata_json FROM audit_logs");
      const blob = JSON.stringify(allLogs);
      for (const s of secrets) {
        if (!s || s.length < 6) continue;
        assert.ok(!blob.includes(s), `Secreto filtrado en auditoria: ${s.slice(0, 4)}...`);
      }
      assert.ok(!/password_hash|mfa_secret|token_hash|mfa_pending_secret|password_salt/i.test(blob));
      assert.ok(count("audit_logs", "action = 'audit.read'") === 0);

      const read = await owner.get("/api/audit?limit=5&entity_type=approval_requests");
      assert.equal(read.status, 200, read.text);
      const readLogs = sql.query("SELECT * FROM audit_logs WHERE action = 'audit.read'");
      assert.equal(readLogs.length, 1);
      assert.equal(readLogs[0].actor_user_id, state.ownerId);
      assert.equal(JSON.parse(readLogs[0].metadata_json).limit, 5);
      assert.equal(JSON.parse(readLogs[0].metadata_json).entity_type, "approval_requests");
      assert.ok(!read.text.includes("mfa_secret"));

      // Append-only real: UPDATE/DELETE prohibidos por triggers en BD.
      assert.throws(() => sql.exec("UPDATE audit_logs SET action = 'x' WHERE action = 'approval.request'"));
      assert.throws(() => sql.exec("DELETE FROM audit_logs WHERE action = 'approval.request'"));
      assert.throws(() => sql.exec("UPDATE approval_decisions SET reason = 'x'"));
      assert.throws(() => sql.exec("DELETE FROM approval_decisions"));
      assert.throws(() => sql.exec("UPDATE approval_executions SET executed_at = '1999-01-01T00:00:00.000Z'"));
      assert.throws(() => sql.exec("DELETE FROM approval_executions"));
      assert.throws(() => sql.exec("DELETE FROM approval_requests"));
      assert.throws(() => sql.exec("UPDATE approval_requests SET status = 'pending' WHERE id = ?", baseApprovedId));
      assert.throws(() => sql.exec("UPDATE approval_requests SET payload_json = '{}' WHERE id = ?", baseApprovedId));
      // No hay endpoints de modificacion/borrado de solicitudes.
      assert.equal((await owner.del(`/api/approvals/requests/${baseApprovedId}`)).status, 404);
      assert.equal((await owner.req("PUT", `/api/approvals/requests/${baseApprovedId}`, { body: {} })).status, 404);
    });

  } finally {
    if (server) stopWorker(server);
    if (process.env.MIO_F12_KEEP_TMP === "1") console.log(`Conservado: ${tmpRoot}`);
    else {
      try { fs.rmSync(tmpRoot, { recursive: true, force: true }); } catch { /* ignore */ }
    }
  }

  const failed = results.filter((r) => !r.ok);
  console.log("\n========================================");
  console.log(`F1.2 RESULTADO: ${results.filter((r) => r.ok).length}/${results.length} PASS, ${failed.length} FAIL`);
  if (failed.length > 0) {
    for (const f of failed) console.log(`  FAIL [${f.group}] ${f.name}: ${f.error?.stack ?? f.error}`);
    if (serverLogs.length) {
      console.log("\n--- Ultimas lineas de logs del worker dev ---");
      console.log(serverLogs.join("").split(/\r?\n/).slice(-80).join("\n"));
    }
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
