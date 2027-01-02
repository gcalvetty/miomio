// E3 (Catalogo) - pruebas aisladas con D1 temporal (--persist-to).
// No usa datos reales, no consulta ni modifica recursos remotos ni la tienda.
// Uso: node crm/tests/e3/catalog-e3.test.mjs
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
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), "mio-crm-e3-"));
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
    const sales = new Client(baseUrl);
    const exec = new Client(baseUrl);

    group("A. Bootstrap y acceso al catalogo");
    const OWNER_PASS = "OwnerCat!2026";
    secrets.push(OWNER_PASS);
    let ownerId = null;
    let ownerSecret = null;

    await test("bootstrap propietario y enrolamiento MFA", async () => {
      const r = await owner.post("/api/auth/bootstrap", {
        first_name: "Ana", last_name: "Catalogo", phone: "70001001", email: "owner.cat@local.test", password: OWNER_PASS,
      });
      assert.equal(r.status, 201);
      ownerId = r.json.user.id;
      const setup = await owner.post("/api/auth/mfa/setup", {});
      assert.equal(setup.status, 200);
      ownerSecret = setup.json.secret;
      secrets.push(ownerSecret);
      const en = await owner.post("/api/auth/mfa/enable", { code: totp(ownerSecret, 0) });
      assert.equal(en.status, 200);
      assert.equal(en.json.mfa_enabled, true);
    });

    let salesId = null;
    const SALES_PASS = "VentasCat!2026";
    const SALES_PASS2 = "VentasCat!2027";
    secrets.push(SALES_PASS, SALES_PASS2);
    await test("owner crea sales_staff; sales cambia contrasena temporal", async () => {
      const u = await owner.post("/api/users", {
        first_name: "Ventas", last_name: "Cat", phone: "70001002", email: "ventas.cat@local.test",
        password: SALES_PASS, role_code: "sales_staff", status: "active",
      });
      assert.equal(u.status, 201);
      salesId = u.json.id;
      const l = await sales.post("/api/auth/login", { identifier: "ventas.cat@local.test", password: SALES_PASS });
      assert.equal(l.status, 200);
      const ch = await sales.post("/api/auth/change-password", { current_password: SALES_PASS, new_password: SALES_PASS2 });
      assert.equal(ch.status, 200);
    });

    let execId = null;
    const EXEC_PASS = "AdminCat!2026";
    const EXEC_PASS2 = "AdminCat!2027";
    secrets.push(EXEC_PASS, EXEC_PASS2);
    await test("owner crea ejecutor admin_general con MFA para doble control", async () => {
      const u = await owner.post("/api/users", {
        first_name: "Admin", last_name: "Ejecutor", phone: "70001003", email: "admin.e3@local.test",
        password: EXEC_PASS, role_code: "admin_general", status: "active",
      });
      assert.equal(u.status, 201);
      execId = u.json.id;
      const l = await exec.post("/api/auth/login", { identifier: "admin.e3@local.test", password: EXEC_PASS });
      assert.equal(l.status, 200);
      const ch = await exec.post("/api/auth/change-password", { current_password: EXEC_PASS, new_password: EXEC_PASS2 });
      assert.equal(ch.status, 200);
      const setup = await exec.post("/api/auth/mfa/setup", {});
      assert.equal(setup.status, 200);
      const execSecret = setup.json.secret;
      secrets.push(execSecret);
      const en = await exec.post("/api/auth/mfa/enable", { code: totp(execSecret, 0) });
      assert.equal(en.status, 200);
      assert.equal(en.json.mfa_enabled, true);
    });

    async function submitAndRun({ operation_type, target_id, payload, requester = owner, executor = exec, reason = "Prueba E3" }) {
      const reqBody = { operation_type, payload, reason };
      if (target_id !== undefined) reqBody.target_id = target_id;
      const created = await requester.post("/api/approvals/requests", reqBody);
      if (created.status !== 201) return { created };
      const id = created.json.request.id;
      const ap = await owner.post(`/api/approvals/requests/${id}/approve`, { reason: "Aprobado E3" });
      if (ap.status !== 200) return { created, ap, id };
      const ex = await executor.post(`/api/approvals/requests/${id}/execute`, {});
      return { created, ap, ex, id, request: ex.json?.request };
    }

    let p1 = null;
    let p2 = null;
    let v1 = null;

    await test("sin sesion el catalogo y sus imagenes deniegan por defecto (401)", async () => {
      assert.equal((await anon.get("/api/products")).status, 401);
      assert.equal((await anon.get("/api/categories")).status, 401);
      assert.equal((await anon.get("/api/images/products/prd_x/img_x.png")).status, 401);
      assert.equal((await anon.post("/api/products", { name: "X", price_bob: 1, category_code: "ropa_nueva" })).status, 401);
      assert.equal((await anon.get("/api/imports")).status, 404);
    });

    await test("matriz RBAC de catalogo: sales_staff solo lectura; escritura 403", async () => {
      const perms = sql.query(`
        SELECT r.code AS role_code, p.code AS perm_code
        FROM role_permissions rp
        JOIN roles r ON r.id = rp.role_id
        JOIN permissions p ON p.id = rp.permission_id
        WHERE p.code IN ('products.read','products.write','inventory.write')
        ORDER BY r.code, p.code
      `);
      const map = {};
      for (const row of perms) (map[row.role_code] ??= []).push(row.perm_code);
      assert.deepEqual(map.owner, ["inventory.write", "products.read", "products.write"]);
      assert.deepEqual(map.superadmin, ["inventory.write", "products.read", "products.write"]);
      assert.deepEqual(map.admin_general, ["inventory.write", "products.read", "products.write"]);
      assert.deepEqual(map.sales_staff, ["products.read"]);

      assert.equal((await sales.get("/api/categories")).status, 200);
      const deniedCreate = await sales.post("/api/products", { name: "No permitido", price_bob: 10, category_code: "ropa_nueva" });
      assert.equal(deniedCreate.status, 403);
      const deniedPatch = await sales.patch("/api/products/prd_inexistente", { name: "No" });
      assert.equal(deniedPatch.status, 403);
      const deniedVariant = await sales.post("/api/products/prd_inexistente/variants", { size_label: "4" });
      assert.equal(deniedVariant.status, 403);
      const deniedVarPatch = await sales.patch("/api/variants/var_inexistente", { color: "Rojo" });
      assert.equal(deniedVarPatch.status, 403);
      const deniedImg = await sales.post("/api/products/prd_inexistente/images", { url: "https://example.test/a.jpg" });
      assert.equal(deniedImg.status, 403);
      assert.equal((await sales.get("/api/images/products/prd_x/img_x.png")).status, 404);
    });

    group("B. Estructura y consulta de categorias y productos");
    await test("categorias semilla disponibles y ordenadas", async () => {
      const r = await owner.get("/api/categories");
      assert.equal(r.status, 200);
      const codes = r.json.categories.map((c) => c.code).sort();
      assert.deepEqual(codes, ["peluches", "ropa_nueva", "ropa_seleccionada"]);
      for (const c of r.json.categories) assert.ok(c.id && c.name && c.active === 1);
    });

    await test("crear producto con variantes, precio, costo y categoria; margen calculado", async () => {
      // Intento directo sin aprobacion: rechazado 409 APPROVAL_REQUIRED sin mutar.
      const beforeCount = Number(sql.query("SELECT count(*) AS n FROM products")[0].n);
      const direct = await owner.post("/api/products", {
        category_code: "ropa_nueva", name: "Directo no permitido", price_bob: 10,
      });
      assert.equal(direct.status, 409);
      assert.equal(direct.json.code, "APPROVAL_REQUIRED");
      assert.equal(Number(sql.query("SELECT count(*) AS n FROM products")[0].n), beforeCount);

      const run = await submitAndRun({
        operation_type: "product.create",
        payload: {
          category_code: "ropa_nueva",
          name: "Conjunto E3 Nino",
          sku: "E3-SKU-001",
          description: "Producto ficticio de prueba E3",
          price_bob: 120,
          cost_bob: 70,
          variants: [
            { size_label: "4", color: "Rojo", variant_code: "4-RJ", min_stock: 1 },
            { size_label: "6", color: "Azul", variant_code: "6-AZ", min_stock: 0 },
          ],
        },
      });
      assert.equal(run.created.status, 201);
      assert.equal(run.ap.status, 200);
      assert.equal(run.ex.status, 200);
      assert.equal(run.request.status, "executed");
      const detail = await exec.get(`/api/products/${run.result ?? run.ex.json.result.entity_id}`);
      assert.equal(detail.status, 200);
      p1 = detail.json.product;
      assert.equal(p1.name, "Conjunto E3 Nino");
      assert.equal(p1.category_code, "ropa_nueva");
      assert.equal(p1.price_bob, 120);
      assert.equal(p1.cost_bob, 70);
      assert.equal(p1.margin_bob, 50);
      assert.equal(p1.status, "active");
      assert.equal(p1.variants.length, 2);
      assert.equal(p1.variants[0].stock_qty, 0);
      assert.equal(p1.variants[0].variant_code, "4-RJ");
      assert.equal(p1.variants[0].size_label, "4");
      assert.equal(p1.variants[0].min_stock, 1);
      v1 = p1.variants.find((v) => v.variant_code === "4-RJ");
    });

    await test("crear producto de peluches con talla libre y sin variantes", async () => {
      const run = await submitAndRun({
        operation_type: "product.create",
        payload: {
          category_code: "peluches",
          name: "Peluche E3 Oso",
          sku: "E3-PLU-001",
          price_bob: 85,
          variants: [{ size_label: "30 cm", color: "Beige", variant_code: "PLU-30-BE" }],
        },
      });
      assert.equal(run.created.status, 201);
      assert.equal(run.ex.status, 200);
      const detail = await owner.get(`/api/products/${run.ex.json.result.entity_id}`);
      p2 = detail.json.product;
      assert.equal(p2.category_code, "peluches");
      assert.equal(p2.variants.length, 1);
      assert.equal(p2.variants[0].size_label, "30 cm");
      assert.equal(p2.cost_bob, null);
      assert.equal(p2.margin_bob, null);

      const runNoVar = await submitAndRun({
        operation_type: "product.create",
        payload: {
          category_code: "ropa_seleccionada",
          name: "Producto E3 sin variantes",
          sku: "E3-NOVAR-001",
          price_bob: 50,
        },
      });
      assert.equal(runNoVar.created.status, 201);
      assert.equal(runNoVar.ex.status, 200);
      const noVar = await owner.get(`/api/products/${runNoVar.ex.json.result.entity_id}`);
      assert.equal(noVar.status, 200);
      assert.equal(noVar.json.product.variants.length, 0);
    });

    await test("validaciones de alta: categoria, nombre, precio, costo, talla y variants", async () => {
      const req = (payload) => owner.post("/api/approvals/requests", {
        operation_type: "product.create", payload, reason: "Validacion E3",
      });
      assert.equal((await req({ category_code: "no_existe", name: "X", price_bob: 10 })).status, 400);
      assert.equal((await req({ category_code: "ropa_nueva", name: "   ", price_bob: 10 })).status, 400);
      assert.equal((await req({ category_code: "ropa_nueva", name: "X", price_bob: -1 })).status, 400);
      assert.equal((await req({ category_code: "ropa_nueva", name: "X", price_bob: 10.5 })).status, 400);
      assert.equal((await req({ category_code: "ropa_nueva", name: "X", price_bob: 10, cost_bob: -2 })).status, 400);
      assert.equal((await req({ category_code: "ropa_nueva", name: "X", price_bob: 10, variants: "no-lista" })).status, 400);
      assert.equal((await req({ category_code: "ropa_nueva", name: "X", price_bob: 10, variants: [{ size_label: "99" }] })).status, 400);
      assert.equal((await req({ category_code: "ropa_nueva", name: "X", price_bob: 10, variants: [null] })).status, 400);
      // El stock inicial no se aprueba por via comercial: solo inventario.
      const stockReq = await req({ category_code: "ropa_nueva", name: "X", price_bob: 10, variants: [{ variant_code: "A", stock_qty: -1 }] });
      assert.equal(stockReq.status, 400);
      assert.equal(stockReq.json.code, "STOCK_REQUIRES_INVENTORY");
    });

    await test("listado y filtros: q, categoria, estado y stock bajo", async () => {
      const all = await owner.get("/api/products");
      assert.equal(all.status, 200);
      assert.ok(all.json.products.some((p) => p.id === p1.id));
      const byQ = await owner.get("/api/products?q=E3-SKU-001");
      assert.equal(byQ.json.products.length, 1);
      assert.equal(byQ.json.products[0].id, p1.id);
      const byCat = await owner.get("/api/products?category=peluches");
      assert.ok(byCat.json.products.every((p) => p.category_code === "peluches"));
      assert.ok(byCat.json.products.some((p) => p.id === p2.id));
      const active = await owner.get("/api/products?status=active");
      assert.ok(active.json.products.every((p) => p.status === "active"));
      const low = await owner.get("/api/products?low_stock=1");
      assert.ok(low.json.products.some((p) => p.id === p1.id));
      const salesList = await sales.get("/api/products");
      assert.equal(salesList.status, 200);
      assert.ok(salesList.json.products.some((p) => p.id === p1.id));
    });

    await test("detalle de producto incluye variantes, imagenes y movimientos", async () => {
      const r = await owner.get(`/api/products/${p1.id}`);
      assert.equal(r.status, 200);
      assert.equal(r.json.product.id, p1.id);
      assert.equal(r.json.product.variants.length, 2);
      assert.ok(Array.isArray(r.json.product.images));
      assert.ok(Array.isArray(r.json.movements));
      assert.equal(r.json.movements.length, 0);
      assert.equal((await owner.get("/api/products/prd_inexistente")).status, 404);
      assert.equal((await sales.get(`/api/products/${p1.id}`)).status, 200);
    });

    group("C. Creacion atomica y rechazo de duplicados");
    await test("SKU duplicado se rechaza 409 sin crear producto", async () => {
      const before = sql.query("SELECT count(*) AS n FROM products")[0].n;
      const beforeReq = sql.query("SELECT count(*) AS n FROM approval_requests")[0].n;
      const r = await owner.post("/api/approvals/requests", {
        operation_type: "product.create",
        payload: { category_code: "ropa_nueva", name: "Duplicado SKU", sku: "E3-SKU-001", price_bob: 10 },
        reason: "SKU duplicado",
      });
      assert.equal(r.status, 409);
      const after = sql.query("SELECT count(*) AS n FROM products")[0].n;
      assert.equal(Number(after), Number(before));
      assert.equal(Number(sql.query("SELECT count(*) AS n FROM approval_requests")[0].n), Number(beforeReq));
    });

    await test("ejecuciones concurrentes de una misma aprobacion: una exito, una rechazada, sin duplicados", async () => {
      const created = await owner.post("/api/approvals/requests", {
        operation_type: "product.create", reason: "Concurrente",
        payload: { category_code: "ropa_nueva", name: "Concurrente A", sku: "E3-RACE-001", price_bob: 20 },
      });
      assert.equal(created.status, 201);
      const reqId = created.json.request.id;
      const ap = await owner.post(`/api/approvals/requests/${reqId}/approve`, { reason: "Aprobado concurrencia" });
      assert.equal(ap.status, 200);
      const [e1, e2] = await Promise.all([
        exec.post(`/api/approvals/requests/${reqId}/execute`, {}),
        exec.post(`/api/approvals/requests/${reqId}/execute`, {}),
      ]);
      assert.deepEqual([e1.status, e2.status].sort(), [200, 409]);
      assert.equal(Number(sql.query("SELECT count(*) AS n FROM products WHERE sku = 'E3-RACE-001'")[0].n), 1);
      assert.equal(Number(sql.query(`SELECT count(*) AS n FROM approval_executions WHERE request_id = '${reqId}'`)[0].n), 1);
    });

    await test("variantes duplicadas o invalidas no dejan producto a medias", async () => {
      const before = sql.query("SELECT count(*) AS n FROM products")[0].n;
      const beforeV = sql.query("SELECT count(*) AS n FROM product_variants")[0].n;
      const beforeReq = sql.query("SELECT count(*) AS n FROM approval_requests")[0].n;
      const dup = await owner.post("/api/approvals/requests", {
        operation_type: "product.create", reason: "Variante duplicada",
        payload: {
          category_code: "ropa_nueva", name: "Var duplicada", sku: "E3-DUP-VAR", price_bob: 10,
          variants: [{ variant_code: "MISMO" }, { variant_code: "MISMO" }],
        },
      });
      assert.equal(dup.status, 409);
      const invalid = await owner.post("/api/approvals/requests", {
        operation_type: "product.create", reason: "Variante invalida",
        payload: {
          category_code: "ropa_nueva", name: "Var invalida", sku: "E3-INV-VAR", price_bob: 10,
          variants: [{ size_label: "4", variant_code: "OK-4" }, { size_label: "99", variant_code: "BAD" }],
        },
      });
      assert.equal(invalid.status, 400);
      assert.equal(Number(sql.query("SELECT count(*) AS n FROM products")[0].n), Number(before));
      assert.equal(Number(sql.query("SELECT count(*) AS n FROM product_variants")[0].n), Number(beforeV));
      assert.equal(Number(sql.query("SELECT count(*) AS n FROM approval_requests")[0].n), Number(beforeReq));
      assert.equal(Number(sql.query("SELECT count(*) AS n FROM products WHERE sku IN ('E3-DUP-VAR','E3-INV-VAR')")[0].n), 0);
    });

    await test("auditoria de creacion registra datos reales sin secretos", async () => {
      const rows = sql.query(`SELECT action, entity_id, before_json, after_json FROM audit_logs WHERE action = 'product.create' AND entity_id = '${p1.id}'`);
      assert.equal(rows.length, 1);
      assert.equal(rows[0].before_json, null);
      const after = parseJson(rows[0].after_json);
      assert.equal(after.name, "Conjunto E3 Nino");
      assert.equal(after.price_bob, 120);
      assert.equal(after.cost_bob, 70);
      assert.equal(after.category_code, "ropa_nueva");
      assert.equal(after.variants_count, 2);
      assert.deepEqual(after.variant_codes.sort(), ["4-RJ", "6-AZ"]);
      for (const s of secrets) assert.ok(!rows[0].after_json.includes(s));
    });

    group("D. Edicion controlada de producto");
    await test("cambio ordinario directo (nombre) funciona; precio/costo/estado requieren aprobacion", async () => {
      // Ordinario: sigue funcionando con products.write.
      const ordinary = await owner.patch(`/api/products/${p1.id}`, { name: "Conjunto E3 Nino Editado" });
      assert.equal(ordinary.status, 200);
      assert.equal(ordinary.json.product.name, "Conjunto E3 Nino Editado");

      // Intento directo sensible: rechazado 409 APPROVAL_REQUIRED sin mutar.
      const direct = await owner.patch(`/api/products/${p1.id}`, { price_bob: 150, cost_bob: 80, status: "archived" });
      assert.equal(direct.status, 409);
      assert.equal(direct.json.code, "APPROVAL_REQUIRED");
      const unchanged = sql.query(`SELECT name, price_bob, cost_bob, status FROM products WHERE id = '${p1.id}'`)[0];
      assert.equal(unchanged.name, "Conjunto E3 Nino Editado");
      assert.equal(Number(unchanged.price_bob), 120);
      assert.equal(Number(unchanged.cost_bob), 70);
      assert.equal(unchanged.status, "active");

      // Via aprobacion previa + doble control.
      const run = await submitAndRun({
        operation_type: "product.update",
        target_id: p1.id,
        payload: { price_bob: 150, cost_bob: 80, status: "archived" },
      });
      assert.equal(run.created.status, 201);
      assert.equal(run.ap.status, 200);
      assert.equal(run.ex.status, 200);
      const detail = await owner.get(`/api/products/${p1.id}`);
      assert.equal(detail.json.product.name, "Conjunto E3 Nino Editado");
      assert.equal(detail.json.product.price_bob, 150);
      assert.equal(detail.json.product.cost_bob, 80);
      assert.equal(detail.json.product.margin_bob, 70);
      assert.equal(detail.json.product.status, "archived");
      const logs = sql.query(`SELECT before_json, after_json FROM audit_logs WHERE action = 'product.update' AND entity_id = '${p1.id}' ORDER BY created_at DESC LIMIT 1`);
      assert.equal(logs.length, 1);
      const before = parseJson(logs[0].before_json);
      const after = parseJson(logs[0].after_json);
      assert.equal(before.price_bob, 120);
      assert.equal(before.cost_bob, 70);
      assert.equal(before.name, "Conjunto E3 Nino Editado");
      assert.equal(after.price_bob, 150);
      assert.equal(after.cost_bob, 80);
      assert.equal(after.name, "Conjunto E3 Nino Editado");
      assert.equal(after.status, "archived");
      assert.ok(after.changed_fields.includes("price_bob"));
    });

    await test("PATCH rechaza SKU duplicado, categoria invalida; sensibles validados en la solicitud", async () => {
      assert.equal((await owner.patch(`/api/products/${p1.id}`, { sku: "E3-PLU-001" })).status, 409);
      const row = sql.query(`SELECT sku FROM products WHERE id = '${p1.id}'`)[0];
      assert.equal(row.sku, "E3-SKU-001");
      // Directos con campos sensibles: siempre 409 APPROVAL_REQUIRED.
      for (const body of [{ status: "borrado" }, { price_bob: -5 }, { cost_bob: -1 }]) {
        const r = await owner.patch(`/api/products/${p1.id}`, body);
        assert.equal(r.status, 409);
        assert.equal(r.json.code, "APPROVAL_REQUIRED");
      }
      // Validacion real al crear la solicitud.
      const req = (payload) => owner.post("/api/approvals/requests", {
        operation_type: "product.update", target_id: p1.id, payload, reason: "Validacion E3",
      });
      assert.equal((await req({ status: "borrado" })).status, 400);
      assert.equal((await req({ price_bob: -5 })).status, 400);
      assert.equal((await req({ cost_bob: -1 })).status, 400);
      assert.equal((await req({ name: "No es sensible" })).status, 400);
      assert.equal((await owner.patch(`/api/products/${p1.id}`, { category_code: "no_existe" })).status, 400);
      assert.equal((await owner.patch("/api/products/prd_inexistente", { name: "X" })).status, 404);
    });

    await test("editar producto no altera stock ni crea movimientos de inventario", async () => {
      const rows = sql.query(`SELECT stock_qty FROM product_variants WHERE product_id = '${p1.id}' ORDER BY variant_code`);
      assert.ok(rows.every((r) => Number(r.stock_qty) === 0));
      assert.equal(Number(sql.query("SELECT count(*) AS n FROM inventory_movements")[0].n), 0);
    });

    await test("cambio de categoria rechaza variantes incompatibles sin modificar el producto", async () => {
      const r = await owner.patch(`/api/products/${p2.id}`, { category_code: "ropa_nueva" });
      assert.equal(r.status, 409);
      const row = sql.query(`SELECT category_id FROM products WHERE id = '${p2.id}'`)[0];
      const cat = sql.query("SELECT id FROM categories WHERE code = 'peluches'")[0];
      assert.equal(row.category_id, cat.id);
    });

    group("E. Variantes y atributos comerciales");
    await test("alta de variante requiere aprobacion; valida duplicado y talla; auditoria", async () => {
      const direct = await owner.post(`/api/products/${p1.id}/variants`, { size_label: "8", variant_code: "8-VR" });
      assert.equal(direct.status, 409);
      assert.equal(direct.json.code, "APPROVAL_REQUIRED");
      const req = (target, payload) => owner.post("/api/approvals/requests", {
        operation_type: "variant.create", target_id: target, payload, reason: "Alta variante E3",
      });
      assert.equal((await req(p1.id, { size_label: "4", color: "Rojo", variant_code: "4-RJ" })).status, 409);
      assert.equal((await req(p1.id, { size_label: "99" })).status, 400);
      assert.equal((await req("prd_inexistente", { size_label: "4" })).status, 404);
      const run = await submitAndRun({
        operation_type: "variant.create",
        target_id: p1.id,
        payload: { size_label: "8", color: "Verde", variant_code: "8-vr", min_stock: 2 },
      });
      assert.equal(run.created.status, 201);
      assert.equal(run.ap.status, 200);
      assert.equal(run.ex.status, 200);
      const variantId = run.ex.json.result.entity_id;
      const row = sql.query(`SELECT * FROM product_variants WHERE id = '${variantId}'`)[0];
      assert.equal(row.variant_code, "8-VR");
      assert.equal(Number(row.stock_qty), 0);
      assert.equal(Number(row.min_stock), 2);
      assert.equal(Number(row.active), 1);
      const logs = sql.query(`SELECT after_json FROM audit_logs WHERE action = 'variant.create' AND entity_id = '${variantId}'`);
      assert.equal(logs.length, 1);
      assert.equal(parseJson(logs[0].after_json).variant_code, "8-VR");
    });

    await test("PATCH variante: ordinarios directos; min_stock/active via aprobacion; stock intacto", async () => {
      const ordinary = await owner.patch(`/api/variants/${v1.id}`, {
        size_label: "5", color: "Rojo Claro", variant_code: "5-rc",
      });
      assert.equal(ordinary.status, 200);
      assert.equal(ordinary.json.variant.variant_code, "5-RC");
      const direct = await owner.patch(`/api/variants/${v1.id}`, { min_stock: 3, active: false });
      assert.equal(direct.status, 409);
      assert.equal(direct.json.code, "APPROVAL_REQUIRED");
      const unchanged = sql.query(`SELECT min_stock, active FROM product_variants WHERE id = '${v1.id}'`)[0];
      assert.equal(Number(unchanged.min_stock), 1);
      assert.equal(Number(unchanged.active), 1);

      const run = await submitAndRun({
        operation_type: "variant.update",
        target_id: v1.id,
        payload: { min_stock: 3, active: false },
      });
      assert.equal(run.created.status, 201);
      assert.equal(run.ap.status, 200);
      assert.equal(run.ex.status, 200);
      const row = sql.query(`SELECT * FROM product_variants WHERE id = '${v1.id}'`)[0];
      assert.equal(row.size_label, "5");
      assert.equal(row.color, "Rojo Claro");
      assert.equal(Number(row.min_stock), 3);
      assert.equal(Number(row.active), 0);
      assert.equal(row.variant_code, "5-RC");
      assert.equal(Number(row.stock_qty), 0);
      const logs = sql.query(`SELECT before_json, after_json FROM audit_logs WHERE action = 'variant.update' AND entity_id = '${v1.id}' ORDER BY created_at DESC LIMIT 1`);
      assert.equal(logs.length, 1);
      const before = parseJson(logs[0].before_json);
      const after = parseJson(logs[0].after_json);
      assert.equal(before.variant_code, "5-RC");
      assert.equal(before.color, "Rojo Claro");
      assert.equal(before.min_stock, 1);
      assert.equal(after.variant_code, "5-RC");
      assert.equal(after.color, "Rojo Claro");
      assert.equal(after.min_stock, 3);
      assert.equal(after.active, 0);
      assert.equal(Number(sql.query("SELECT count(*) AS n FROM inventory_movements")[0].n), 0);
    });

    await test("PATCH variante rechaza stock_qty, product_id, codigo duplicado; sensibles validados en solicitud", async () => {
      assert.equal((await owner.patch(`/api/variants/${v1.id}`, { stock_qty: 99 })).status, 400);
      assert.equal((await owner.patch(`/api/variants/${v1.id}`, { product_id: p2.id })).status, 400);
      assert.equal((await owner.patch(`/api/variants/${v1.id}`, { variant_code: "6-AZ" })).status, 409);
      // Directos sensibles: 409 APPROVAL_REQUIRED.
      for (const body of [{ active: "si" }, { min_stock: -1 }]) {
        const r = await owner.patch(`/api/variants/${v1.id}`, body);
        assert.equal(r.status, 409);
        assert.equal(r.json.code, "APPROVAL_REQUIRED");
      }
      // Validacion en la solicitud.
      const req = (payload) => owner.post("/api/approvals/requests", {
        operation_type: "variant.update", target_id: v1.id, payload, reason: "Validacion variante E3",
      });
      assert.equal((await req({ active: "si" })).status, 400);
      assert.equal((await req({ min_stock: -1 })).status, 400);
      assert.equal((await req({ color: "No sensible" })).status, 400);
      assert.equal((await owner.patch(`/api/variants/${v1.id}`, { size_label: "99" })).status, 400);
      assert.equal((await owner.patch("/api/variants/var_inexistente", { color: "X" })).status, 404);
      const row = sql.query(`SELECT stock_qty, variant_code FROM product_variants WHERE id = '${v1.id}'`)[0];
      assert.equal(Number(row.stock_qty), 0);
      assert.equal(row.variant_code, "5-RC");
    });

    group("F. Imagenes y auditoria de operaciones");
    await test("registrar imagen por URL valida y rechazar esquemas peligrosos", async () => {
      const bad1 = await owner.post(`/api/products/${p1.id}/images`, { url: "javascript:alert(1)" });
      assert.equal(bad1.status, 400);
      const bad2 = await owner.post(`/api/products/${p1.id}/images`, { url: "data:image/png;base64,AAAA" });
      assert.equal(bad2.status, 400);
      const ok = await owner.post(`/api/products/${p1.id}/images`, { url: "https://example.test/e3.jpg", sort_order: 2 });
      assert.equal(ok.status, 201);
      assert.equal(ok.json.image.url, "https://example.test/e3.jpg");
      const detail = await owner.get(`/api/products/${p1.id}`);
      assert.equal(detail.json.product.images.length, 1);
      assert.equal(detail.json.product.images[0].url, "https://example.test/e3.jpg");
      const logs = sql.query(`SELECT after_json FROM audit_logs WHERE action = 'product.image_add' AND entity_id = '${p1.id}'`);
      assert.ok(logs.length >= 1);
      assert.equal(parseJson(logs[logs.length - 1].after_json).url, "https://example.test/e3.jpg");
    });

    await test("subir imagen multipart a R2 local, servir solo autenticado y con prefijo products/", async () => {
      const fd = new FormData();
      fd.append("file", new Blob([new Uint8Array([0x89, 0x50, 0x4e, 0x47])], { type: "image/png" }), "test.png");
      const up = await owner.req("POST", `/api/products/${p1.id}/images`, { rawBody: fd });
      assert.equal(up.status, 201);
      const key = up.json.image.file_key;
      assert.match(key, /^products\/prd_[a-z0-9]+\/img_[a-z0-9]+\.png$/);
      const url = `/api/images/${key}`;
      const anonGet = await anon.get(url);
      assert.equal(anonGet.status, 401);
      const salesGet = await sales.get(url);
      assert.equal(salesGet.status, 200);
      assert.match(salesGet.headers.get("content-type") ?? "", /image\/png/);
      const wrongPrefix = await owner.get("/api/images/external/x.jpg");
      assert.equal(wrongPrefix.status, 404);
      const traversal = await owner.get("/api/images/products/../secret.png");
      assert.equal(traversal.status, 404);
    });

    await test("auditoria del catalogo: eventos esperados y sin datos sensibles de auth", async () => {
      const actions = sql.query("SELECT DISTINCT action FROM audit_logs").map((r) => r.action);
      for (const expected of ["product.create", "product.update", "variant.create", "variant.update", "product.image_add"]) {
        assert.ok(actions.includes(expected), `falta auditoria ${expected}`);
      }
      const all = JSON.stringify(sql.query("SELECT before_json, after_json, metadata_json FROM audit_logs"));
      for (const s of secrets) assert.ok(!all.includes(s));
      assert.ok(!/password_hash|mfa_secret|token_hash/.test(all));
      const actor = sql.query(`SELECT count(*) AS n FROM audit_logs WHERE action = 'product.update' AND actor_user_id = '${execId}'`)[0];
      assert.ok(Number(actor.n) >= 1);
      const approvalActions = sql.query("SELECT DISTINCT action FROM audit_logs WHERE action LIKE 'approval.%'").map((r) => r.action);
      for (const expected of ["approval.request", "approval.approve", "approval.execute"]) {
        assert.ok(approvalActions.includes(expected), `falta auditoria ${expected}`);
      }
    });

    group("G. Integridad, alcance y limites");
    await test("integridad SQLite, llaves foraneas y migraciones 0001-0008", async () => {
      const db = new DatabaseSync(findSqliteFile(devDir));
      try {
        assert.equal(db.prepare("PRAGMA integrity_check").all()[0]?.integrity_check, "ok");
        assert.deepEqual(db.prepare("PRAGMA foreign_key_check").all(), []);
        const names = db.prepare("SELECT name FROM d1_migrations ORDER BY name").all().map((r) => r.name);
        for (let i = 1; i <= 8; i++) assert.ok(names.some((n) => n.startsWith(`000${i}_`)));
      } finally {
        db.close();
      }
    });

    await test("el catalogo E3 no modifica stock ni crea movimientos de inventario", async () => {
      assert.equal(Number(sql.query("SELECT count(*) AS n FROM inventory_movements")[0].n), 0);
      const totalStock = sql.query("SELECT COALESCE(SUM(stock_qty), 0) AS s FROM product_variants")[0].s;
      assert.equal(Number(totalStock), 0);
    });

    await test("datos de prueba permanecen aislados en la D1 temporal (sin tocar la persistente)", async () => {
      const rows = sql.query("SELECT count(*) AS n FROM products WHERE sku LIKE 'E3-%'")[0];
      assert.ok(Number(rows.n) >= 2);
      assert.ok(devDir.startsWith(os.tmpdir()));
    });
  } finally {
    if (server) stopWorker(server);
    if (process.env.MIO_E3_KEEP_TMP === "1") console.log(`Conservado: ${tmpRoot}`);
    else {
      try { fs.rmSync(tmpRoot, { recursive: true, force: true }); } catch { /* ignore */ }
    }
  }

  const failed = results.filter((r) => !r.ok);
  console.log("\n========================================");
  console.log(`E3 RESULTADO: ${results.filter((r) => r.ok).length}/${results.length} PASS, ${failed.length} FAIL`);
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
  console.error(err);
  process.exitCode = 1;
});
