import { Hono } from "hono";
import { requireAuth, requirePerm } from "./auth";
import {
  ApiError,
  AppEnv,
  asInt,
  audit,
  cleanText,
  newId,
  notify,
  nowIso,
  optionalText,
  readJsonBody,
  requireText,
} from "./util";

const ALLOWED_SIZES = new Set([
  "2", "3", "4", "5", "6", "7", "8", "10", "12", "14", "16",
  "0-3", "3-6", "6-9", "9-12", "12-18",
]);

function normalizeSize(value: unknown): string | null {
  const raw = cleanText(value).toLowerCase().replace(/[–—]/g, "-").replace(/\s+/g, "");
  if (!raw) return null;
  let v = raw;
  if (v.endsWith("meses")) v = v.slice(0, -5);
  if (v.endsWith("m")) v = v.slice(0, -1);
  v = v.replace(/-+/g, "-").replace(/^-|-$/g, "");
  return v;
}

function validateSize(value: unknown, categoryCode: string): string | null {
  const v = normalizeSize(value);
  if (!v) return null;
  if (categoryCode === "peluches") return cleanText(value).slice(0, 60);
  if (!ALLOWED_SIZES.has(v)) {
    throw new ApiError(400, `Talla invalida: ${value}. Permitidas: 2,3,4,5,6,7,8,10,12,14,16,0-3,3-6,6-9,9-12,12-18`);
  }
  return v;
}

function nowIsoLocal() {
  return nowIso();
}

function isUniqueConstraintError(err: unknown): boolean {
  const msg = String((err as { message?: unknown } | null)?.message ?? err ?? "");
  return /UNIQUE constraint failed/i.test(msg);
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

type ParsedVariant = {
  size_label: string | null;
  color: string | null;
  variant_code: string;
  stock_qty: number;
  min_stock: number;
};

function parseVariantInput(raw: unknown, categoryCode: string): ParsedVariant {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    throw new ApiError(400, "Variante invalida");
  }
  const body = raw as Record<string, any>;
  const sizeLabel = validateSize(body.size_label ?? body.size, categoryCode);
  const color = optionalText(body.color, 60);
  const rawCode = optionalText(body.variant_code ?? body.code, 60);
  const variantCode = (rawCode || [sizeLabel, color].filter(Boolean).join("-") || "UNICA").toUpperCase();
  if (variantCode.length > 60) throw new ApiError(400, "variant_code excede 60 caracteres");
  const stockRaw = body.stock_qty;
  const minRaw = body.min_stock;
  const stock = stockRaw === undefined || stockRaw === null || stockRaw === "" ? 0 : asInt(stockRaw, "stock_qty", { min: 0 });
  const min_stock = minRaw === undefined || minRaw === null || minRaw === "" ? 0 : asInt(minRaw, "min_stock", { min: 0 });
  return { size_label: sizeLabel, color, variant_code: variantCode, stock_qty: stock, min_stock };
}

function validateImageUrl(value: unknown): string {
  const url = requireText(value, "url", 1000);
  if (!/^(https?:\/\/|\/api\/images\/products\/)/i.test(url)) {
    throw new ApiError(400, "url de imagen invalida");
  }
  return url;
}

async function getCategory(db: D1Database, ref: unknown): Promise<any> {
  const key = String(ref ?? "").trim();
  const cat = await db.prepare(`SELECT * FROM categories WHERE (id = ? OR code = ?) AND active = 1 LIMIT 1`).bind(key, key).first<any>();
  if (!cat) throw new ApiError(400, "Categoria invalida");
  return cat;
}

async function hydrateProducts(db: D1Database, products: any[]): Promise<any[]> {
  if (products.length === 0) return [];
  const ids = products.map((p) => p.id);
  const placeholders = ids.map(() => "?").join(",");
  const variants = await db.prepare(`SELECT * FROM product_variants WHERE product_id IN (${placeholders}) ORDER BY created_at ASC`).bind(...ids).all<any>();
  const images = await db.prepare(`SELECT * FROM product_images WHERE product_id IN (${placeholders}) ORDER BY sort_order ASC, created_at ASC`).bind(...ids).all<any>();
  const categories = await db.prepare(`SELECT * FROM categories`).all<any>();
  const catMap = new Map((categories.results ?? []).map((c: any) => [c.id, c]));
  const vMap = new Map<string, any[]>();
  for (const v of variants.results ?? []) {
    if (!vMap.has(v.product_id)) vMap.set(v.product_id, []);
    vMap.get(v.product_id)!.push(v);
  }
  const iMap = new Map<string, any[]>();
  for (const im of images.results ?? []) {
    if (!iMap.has(im.product_id)) iMap.set(im.product_id, []);
    iMap.get(im.product_id)!.push(im);
  }
  return products.map((p) => ({
    ...p,
    category_code: (catMap.get(p.category_id) as any)?.code ?? null,
    category_name: (catMap.get(p.category_id) as any)?.name ?? null,
    variants: vMap.get(p.id) ?? [],
    images: iMap.get(p.id) ?? [],
    margin_bob: p.cost_bob !== null && p.cost_bob !== undefined ? p.price_bob - p.cost_bob : null,
  }));
}

export const catalogRoutes = new Hono<AppEnv>();

catalogRoutes.use("/images/*", requireAuth, requirePerm("products.read"));
catalogRoutes.use("/products*", requireAuth);
catalogRoutes.use("/variants*", requireAuth);
catalogRoutes.use("/inventory*", requireAuth);
catalogRoutes.use("/categories*", requireAuth);

// Imagenes del catalogo: acceso autenticado con products.read y solo claves
// del prefijo de productos subidos por el CRM.
catalogRoutes.get("/images/*", async (c) => {
  if (!c.env.IMAGES) throw new ApiError(503, "Almacenamiento de imagenes no configurado");
  const path = c.req.path;
  const marker = "/api/images/";
  const idx = path.indexOf(marker);
  let key = "";
  try {
    key = decodeURIComponent(idx >= 0 ? path.slice(idx + marker.length) : "");
  } catch {
    throw new ApiError(404, "Imagen no encontrada");
  }
  if (!/^products\/[A-Za-z0-9_-]+\/[A-Za-z0-9_-]+\.(jpg|jpeg|png|webp|gif)$/i.test(key)) {
    throw new ApiError(404, "Imagen no encontrada");
  }
  const obj = await c.env.IMAGES.get(key);
  if (!obj) throw new ApiError(404, "Imagen no encontrada");
  const headers = new Headers();
  obj.writeHttpMetadata(headers);
  headers.set("Cache-Control", "private, max-age=3600");
  return new Response(obj.body, { headers });
});

catalogRoutes.get("/categories", requirePerm("products.read"), async (c) => {
  const rows = await c.env.DB.prepare(`SELECT * FROM categories ORDER BY name`).all();
  return c.json({ categories: rows.results ?? [] });
});

catalogRoutes.get("/products", requirePerm("products.read"), async (c) => {
  const q = String(c.req.query("q") ?? "").trim();
  const category = String(c.req.query("category") ?? "").trim();
  const status = String(c.req.query("status") ?? "").trim();
  const low = c.req.query("low_stock");
  const clauses: string[] = ["1 = 1"];
  const params: any[] = [];
  if (status) {
    clauses.push("p.status = ?");
    params.push(status);
  }
  if (category) {
    clauses.push("(c.code = ? OR c.id = ?)");
    params.push(category, category);
  }
  if (q) {
    clauses.push("(p.name LIKE ? OR p.sku LIKE ? OR p.description LIKE ?)");
    params.push(`%${q}%`, `%${q}%`, `%${q}%`);
  }
  if (low === "1" || low === "true") {
    clauses.push("EXISTS (SELECT 1 FROM product_variants v2 WHERE v2.product_id = p.id AND v2.active = 1 AND v2.stock_qty <= v2.min_stock)");
  }
  const rows = await c.env.DB.prepare(
    `SELECT p.* FROM products p JOIN categories c ON c.id = p.category_id
     WHERE ${clauses.join(" AND ")} ORDER BY p.created_at DESC LIMIT 300`,
  )
    .bind(...params)
    .all<any>();
  return c.json({ products: await hydrateProducts(c.env.DB, rows.results ?? []) });
});

catalogRoutes.post("/products", requirePerm("products.write"), async (c) => {
  const body = await readJsonBody(c.req.raw);
  const category = await getCategory(c.env.DB, body.category_id ?? body.category_code ?? body.category);
  const name = requireText(body.name, "name", 160);
  const sku = optionalText(body.sku, 60);
  const description = optionalText(body.description, 1000);
  const price_bob = asInt(body.price_bob, "price_bob", { min: 0 });
  const cost_bob = body.cost_bob === undefined || body.cost_bob === null || body.cost_bob === ""
    ? null
    : asInt(body.cost_bob, "cost_bob", { min: 0 });

  if (body.variants !== undefined && !Array.isArray(body.variants)) {
    throw new ApiError(400, "variants debe ser una lista");
  }
  const parsedVariants = (Array.isArray(body.variants) ? body.variants : []).map((raw) => parseVariantInput(raw, category.code));
  const seenCodes = new Set<string>();
  for (const v of parsedVariants) {
    if (seenCodes.has(v.variant_code)) {
      throw new ApiError(409, `Variante duplicada en la solicitud: ${v.variant_code}`);
    }
    seenCodes.add(v.variant_code);
  }
  if (sku) {
    const dup = await c.env.DB.prepare(`SELECT id FROM products WHERE sku = ? LIMIT 1`).bind(sku).first<any>();
    if (dup) throw new ApiError(409, "Ya existe un producto con ese SKU");
  }

  const now = nowIsoLocal();
  const productId = newId("prd");
  const actorId = c.get("user").id;
  const statements: D1PreparedStatement[] = [
    c.env.DB.prepare(
      `INSERT INTO products (id, category_id, sku, name, description, price_bob, cost_bob, status, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'active', ?, ?)`,
    ).bind(productId, category.id, sku, name, description, price_bob, cost_bob, now, now),
  ];
  for (const v of parsedVariants) {
    const variantId = newId("var");
    statements.push(
      c.env.DB.prepare(
        `INSERT INTO product_variants (id, product_id, size_label, color, variant_code, stock_qty, min_stock, active, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`,
      ).bind(variantId, productId, v.size_label, v.color, v.variant_code, v.stock_qty, v.min_stock, now, now),
    );
    if (v.stock_qty > 0) {
      statements.push(
        c.env.DB.prepare(
          `INSERT INTO inventory_movements (id, variant_id, movement_type, quantity, signed_quantity, previous_stock, new_stock, reason, reference_type, reference_id, actor_user_id, created_at)
           VALUES (?, ?, 'IN', ?, ?, 0, ?, 'Stock inicial', 'product', ?, ?, ?)`,
        ).bind(newId("mov"), variantId, v.stock_qty, v.stock_qty, v.stock_qty, productId, actorId, now),
      );
    }
  }
  try {
    await c.env.DB.batch(statements);
  } catch (err) {
    if (isUniqueConstraintError(err)) throw new ApiError(409, "Conflicto de unicidad al crear el producto (SKU o variante)");
    throw err;
  }

  const created = await c.env.DB.prepare(`SELECT * FROM products WHERE id = ?`).bind(productId).first<any>();
  await audit(c.env.DB, actorId, "product.create", "products", productId, {
    after: {
      ...productAuditView(created),
      category_code: category.code,
      variants_count: parsedVariants.length,
      variant_codes: parsedVariants.map((v) => v.variant_code),
    },
  });
  const hydrated = await hydrateProducts(c.env.DB, created ? [created] : []);
  return c.json({ ok: true, product: hydrated[0] }, 201);
});

catalogRoutes.get("/products/:id", requirePerm("products.read"), async (c) => {
  const id = c.req.param("id");
  const row = await c.env.DB.prepare(`SELECT * FROM products WHERE id = ?`).bind(id).first<any>();
  if (!row) throw new ApiError(404, "Producto no encontrado");
  const hydrated = await hydrateProducts(c.env.DB, [row]);
  const movements = await c.env.DB.prepare(
    `SELECT m.*, v.variant_code, v.size_label, v.color
     FROM inventory_movements m JOIN product_variants v ON v.id = m.variant_id
     WHERE v.product_id = ? ORDER BY m.created_at DESC LIMIT 100`,
  )
    .bind(id)
    .all();
  return c.json({ product: hydrated[0], movements: movements.results ?? [] });
});

catalogRoutes.patch("/products/:id", requirePerm("products.write"), async (c) => {
  const id = c.req.param("id");
  const existing = await c.env.DB.prepare(`SELECT * FROM products WHERE id = ?`).bind(id).first<any>();
  if (!existing) throw new ApiError(404, "Producto no encontrado");
  const body = await readJsonBody(c.req.raw);
  const updates: string[] = [];
  const params: any[] = [];
  let nextCategory: any = null;
  if (body.category_id !== undefined || body.category_code !== undefined) {
    nextCategory = await getCategory(c.env.DB, body.category_id ?? body.category_code);
    updates.push("category_id = ?");
    params.push(nextCategory.id);
  }
  if (body.name !== undefined) { updates.push("name = ?"); params.push(requireText(body.name, "name", 160)); }
  if (body.sku !== undefined) {
    const nextSku = optionalText(body.sku, 60);
    if (nextSku) {
      const dup = await c.env.DB.prepare(`SELECT id FROM products WHERE sku = ? AND id <> ? LIMIT 1`).bind(nextSku, id).first<any>();
      if (dup) throw new ApiError(409, "Ya existe un producto con ese SKU");
    }
    updates.push("sku = ?");
    params.push(nextSku);
  }
  if (body.description !== undefined) { updates.push("description = ?"); params.push(optionalText(body.description, 1000)); }
  if (body.price_bob !== undefined) { updates.push("price_bob = ?"); params.push(asInt(body.price_bob, "price_bob", { min: 0 })); }
  if (body.cost_bob !== undefined) {
    updates.push("cost_bob = ?");
    params.push(body.cost_bob === null || body.cost_bob === "" ? null : asInt(body.cost_bob, "cost_bob", { min: 0 }));
  }
  if (body.status !== undefined) {
    if (!["active", "archived"].includes(body.status)) throw new ApiError(400, "Estado invalido");
    updates.push("status = ?");
    params.push(body.status);
  }
  if (updates.length === 0) return c.json({ ok: true });
  if (nextCategory && nextCategory.id !== existing.category_id) {
    const existingVariants = await c.env.DB.prepare(
      `SELECT size_label, variant_code FROM product_variants WHERE product_id = ?`,
    ).bind(id).all<any>();
    for (const variant of existingVariants.results ?? []) {
      try {
        validateSize(variant.size_label, nextCategory.code);
      } catch {
        throw new ApiError(
          409,
          `La categoria ${nextCategory.code} no admite la talla "${variant.size_label ?? ""}" de la variante ${variant.variant_code}; ajuste las variantes antes de cambiar de categoria`,
        );
      }
    }
  }
  updates.push("updated_at = ?");
  params.push(nowIso(), id);
  try {
    await c.env.DB.prepare(`UPDATE products SET ${updates.join(", ")} WHERE id = ?`).bind(...params).run();
  } catch (err) {
    if (isUniqueConstraintError(err)) throw new ApiError(409, "Ya existe un producto con ese SKU");
    throw err;
  }
  const updated = await c.env.DB.prepare(`SELECT * FROM products WHERE id = ?`).bind(id).first<any>();
  await audit(c.env.DB, c.get("user").id, "product.update", "products", id, {
    before: productAuditView(existing),
    after: { ...productAuditView(updated), changed_fields: Object.keys(body).filter((k) => k !== "id") },
  });
  const hydrated = await hydrateProducts(c.env.DB, updated ? [updated] : []);
  return c.json({ ok: true, product: hydrated[0] });
});

catalogRoutes.post("/products/:id/variants", requirePerm("products.write"), async (c) => {
  const productId = c.req.param("id");
  const product = await c.env.DB.prepare(
    `SELECT p.*, c.code AS category_code FROM products p JOIN categories c ON c.id = p.category_id WHERE p.id = ?`,
  ).bind(productId).first<any>();
  if (!product) throw new ApiError(404, "Producto no encontrado");
  const body = await readJsonBody(c.req.raw);
  const parsed = parseVariantInput(body, product.category_code);
  const dup = await c.env.DB.prepare(
    `SELECT id FROM product_variants WHERE product_id = ? AND variant_code = ? LIMIT 1`,
  ).bind(productId, parsed.variant_code).first<any>();
  if (dup) throw new ApiError(409, "Ya existe una variante con ese codigo para el producto");
  const now = nowIso();
  const id = newId("var");
  const actorId = c.get("user").id;
  const statements: D1PreparedStatement[] = [
    c.env.DB.prepare(
      `INSERT INTO product_variants (id, product_id, size_label, color, variant_code, stock_qty, min_stock, active, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`,
    ).bind(id, productId, parsed.size_label, parsed.color, parsed.variant_code, parsed.stock_qty, parsed.min_stock, now, now),
  ];
  if (parsed.stock_qty > 0) {
    statements.push(
      c.env.DB.prepare(
        `INSERT INTO inventory_movements (id, variant_id, movement_type, quantity, signed_quantity, previous_stock, new_stock, reason, reference_type, reference_id, actor_user_id, created_at)
         VALUES (?, ?, 'IN', ?, ?, 0, ?, 'Stock inicial', 'variant', ?, ?, ?)`,
      ).bind(newId("mov"), id, parsed.stock_qty, parsed.stock_qty, parsed.stock_qty, id, actorId, now),
    );
  }
  try {
    await c.env.DB.batch(statements);
  } catch (err) {
    if (isUniqueConstraintError(err)) throw new ApiError(409, "Ya existe una variante con ese codigo para el producto");
    throw err;
  }
  const variant = await c.env.DB.prepare(`SELECT * FROM product_variants WHERE id = ?`).bind(id).first<any>();
  await audit(c.env.DB, actorId, "variant.create", "product_variants", id, { after: variantAuditView(variant) });
  return c.json({ ok: true, variant }, 201);
});

catalogRoutes.patch("/variants/:id", requirePerm("products.write"), async (c) => {
  const id = c.req.param("id");
  const existing = await c.env.DB.prepare(
    `SELECT v.*, p.category_id, c.code AS category_code
     FROM product_variants v
     JOIN products p ON p.id = v.product_id
     JOIN categories c ON c.id = p.category_id
     WHERE v.id = ?`,
  ).bind(id).first<any>();
  if (!existing) throw new ApiError(404, "Variante no encontrada");
  const body = await readJsonBody(c.req.raw);
  if (body.stock_qty !== undefined) {
    throw new ApiError(400, "El stock no se modifica desde la edicion de catalogo");
  }
  if (body.product_id !== undefined) {
    throw new ApiError(400, "No se puede cambiar el producto de una variante");
  }
  const updates: string[] = [];
  const params: any[] = [];
  if (body.size_label !== undefined || body.size !== undefined) {
    updates.push("size_label = ?");
    params.push(validateSize(body.size_label ?? body.size, existing.category_code));
  }
  if (body.variant_code !== undefined || body.code !== undefined) {
    const nextCode = optionalText(body.variant_code ?? body.code, 60);
    if (!nextCode) throw new ApiError(400, "variant_code es obligatorio");
    const upper = nextCode.toUpperCase();
    const dup = await c.env.DB.prepare(
      `SELECT id FROM product_variants WHERE product_id = ? AND variant_code = ? AND id <> ? LIMIT 1`,
    ).bind(existing.product_id, upper, id).first<any>();
    if (dup) throw new ApiError(409, "Ya existe una variante con ese codigo para el producto");
    updates.push("variant_code = ?");
    params.push(upper);
  }
  if (body.min_stock !== undefined) { updates.push("min_stock = ?"); params.push(asInt(body.min_stock, "min_stock", { min: 0 })); }
  if (body.active !== undefined) {
    const active = body.active === true || body.active === 1 || body.active === "1"
      ? 1
      : body.active === false || body.active === 0 || body.active === "0"
        ? 0
        : null;
    if (active === null) throw new ApiError(400, "active invalido");
    updates.push("active = ?");
    params.push(active);
  }
  if (body.color !== undefined) { updates.push("color = ?"); params.push(optionalText(body.color, 60)); }
  if (updates.length === 0) return c.json({ ok: true });
  updates.push("updated_at = ?");
  params.push(nowIso(), id);
  try {
    await c.env.DB.prepare(`UPDATE product_variants SET ${updates.join(", ")} WHERE id = ?`).bind(...params).run();
  } catch (err) {
    if (isUniqueConstraintError(err)) throw new ApiError(409, "Ya existe una variante con ese codigo para el producto");
    throw err;
  }
  const variant = await c.env.DB.prepare(`SELECT * FROM product_variants WHERE id = ?`).bind(id).first<any>();
  await audit(c.env.DB, c.get("user").id, "variant.update", "product_variants", id, {
    before: variantAuditView(existing),
    after: { ...variantAuditView(variant), changed_fields: Object.keys(body).filter((k) => k !== "id") },
  });
  return c.json({ ok: true, variant });
});

catalogRoutes.post("/products/:id/images", requirePerm("products.write"), async (c) => {
  const productId = c.req.param("id");
  const product = await c.env.DB.prepare(`SELECT id FROM products WHERE id = ?`).bind(productId).first();
  if (!product) throw new ApiError(404, "Producto no encontrado");
  const contentType = c.req.header("content-type") ?? "";
  if (contentType.includes("multipart/form-data")) {
    if (!c.env.IMAGES) throw new ApiError(503, "R2 local no configurado");
    const form = await c.req.raw.formData();
    const file = form.get("file");
    if (!(file instanceof File)) throw new ApiError(400, "Archivo requerido");
    const allowed = ["image/jpeg", "image/png", "image/webp", "image/gif"];
    if (!allowed.includes(file.type)) throw new ApiError(400, "Tipo de imagen no permitido");
    if (file.size > 5 * 1024 * 1024) throw new ApiError(400, "Imagen supera 5MB");
    const ext = file.type === "image/jpeg" ? "jpg" : file.type.split("/")[1];
    const key = `products/${productId}/${newId("img")}.${ext}`;
    await c.env.IMAGES.put(key, await file.arrayBuffer(), { httpMetadata: { contentType: file.type } });
    const id = newId("pim");
    await c.env.DB.prepare(`INSERT INTO product_images (id, product_id, file_key, url, sort_order) VALUES (?, ?, ?, ?, ?)`)
      .bind(id, productId, key, `/api/images/${key}`, asInt(form.get("sort_order") ?? 0, "sort_order", { min: 0 }))
      .run();
    await audit(c.env.DB, c.get("user").id, "product.image_add", "products", productId, { after: { id, key } });
    return c.json({ ok: true, image: { id, file_key: key, url: `/api/images/${key}` } }, 201);
  }
  const body = await readJsonBody(c.req.raw);
  const url = validateImageUrl(body.url);
  const fileKey = optionalText(body.file_key, 300) ?? `external/${newId("img")}`;
  const id = newId("pim");
  const sortOrder = body.sort_order !== undefined ? asInt(body.sort_order, "sort_order", { min: 0 }) : 0;
  await c.env.DB.prepare(`INSERT INTO product_images (id, product_id, file_key, url, sort_order) VALUES (?, ?, ?, ?, ?)`)
    .bind(id, productId, fileKey, url, sortOrder)
    .run();
  await audit(c.env.DB, c.get("user").id, "product.image_add", "products", productId, { after: { id, url, sort_order: sortOrder } });
  return c.json({ ok: true, image: { id, file_key: fileKey, url, sort_order: sortOrder } }, 201);
});

catalogRoutes.get("/inventory/movements", requirePerm("products.read"), async (c) => {
  const limit = Math.min(Number(c.req.query("limit") ?? 200) || 200, 500);
  const rows = await c.env.DB.prepare(
    `SELECT m.*, v.variant_code, v.size_label, v.color, v.product_id, p.name AS product_name
     FROM inventory_movements m
     JOIN product_variants v ON v.id = m.variant_id
     JOIN products p ON p.id = v.product_id
     ORDER BY m.created_at DESC LIMIT ?`,
  )
    .bind(limit)
    .all();
  return c.json({ movements: rows.results ?? [] });
});

catalogRoutes.get("/inventory/low-stock", requirePerm("products.read"), async (c) => {
  const rows = await c.env.DB.prepare(
    `SELECT v.*, p.name AS product_name, p.price_bob, p.status AS product_status
     FROM product_variants v JOIN products p ON p.id = v.product_id
     WHERE v.active = 1 AND p.status = 'active' AND v.stock_qty <= v.min_stock
     ORDER BY v.stock_qty ASC LIMIT 200`,
  ).all();
  return c.json({ items: rows.results ?? [] });
});

catalogRoutes.post("/variants/:id/movements", requirePerm("inventory.write"), async (c) => {
  const variantId = c.req.param("id");
  const variant = await c.env.DB.prepare(
    `SELECT v.*, p.name AS product_name FROM product_variants v JOIN products p ON p.id = v.product_id WHERE v.id = ?`,
  ).bind(variantId).first<any>();
  if (!variant) throw new ApiError(404, "Variante no encontrada");
  const body = await readJsonBody(c.req.raw);
  const type = String(body.movement_type ?? "").toUpperCase();
  if (!["IN", "OUT", "ADJUSTMENT"].includes(type)) throw new ApiError(400, "movement_type invalido (IN|OUT|ADJUSTMENT)");
  const qty = asInt(body.quantity, "quantity", { min: type === "ADJUSTMENT" ? 0 : 1 });
  const reason = optionalText(body.reason, 300);
  const now = nowIso();
  const previous = Number(variant.stock_qty);
  let newStock: number;
  let signed: number;
  let quantityColumn: number;
  if (type === "IN") {
    signed = qty;
    quantityColumn = qty;
    newStock = previous + qty;
    await c.env.DB.prepare(`UPDATE product_variants SET stock_qty = ?, updated_at = ? WHERE id = ?`).bind(newStock, now, variantId).run();
  } else if (type === "OUT") {
    signed = -qty;
    quantityColumn = qty;
    if (previous < qty) throw new ApiError(400, "Stock insuficiente");
    const res = await c.env.DB.prepare(
      `UPDATE product_variants SET stock_qty = stock_qty - ?, updated_at = ? WHERE id = ? AND stock_qty >= ? RETURNING stock_qty`,
    )
      .bind(qty, now, variantId, qty)
      .first<any>();
    if (!res) throw new ApiError(400, "Stock insuficiente");
    newStock = Number(res.stock_qty);
  } else {
    newStock = qty; // ADJUSTMENT: quantity is the absolute new stock
    signed = newStock - previous;
    if (signed === 0) throw new ApiError(400, "El ajuste no cambia el stock");
    quantityColumn = Math.abs(signed);
    await c.env.DB.prepare(`UPDATE product_variants SET stock_qty = ?, updated_at = ? WHERE id = ?`).bind(newStock, now, variantId).run();
  }
  const movementId = newId("mov");
  await c.env.DB.prepare(
    `INSERT INTO inventory_movements (id, variant_id, movement_type, quantity, signed_quantity, previous_stock, new_stock, reason, reference_type, reference_id, actor_user_id, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'manual', ?, ?, ?)`,
  )
    .bind(movementId, variantId, type, quantityColumn, signed, previous, newStock, reason, movementId, c.get("user").id, now)
    .run();
  await audit(c.env.DB, c.get("user").id, "inventory.movement", "product_variants", variantId, {
    before: { stock_qty: previous },
    after: { stock_qty: newStock, type, quantity: signed, reason },
  });
  if (newStock <= Number(variant.min_stock)) {
    await notify(
      c.env.DB,
      "low_stock",
      "Stock bajo",
      `${variant.product_name} (${variant.variant_code}) tiene ${newStock} unidades (minimo ${variant.min_stock}).`,
      { severity: "warning", entity_type: "product_variants", entity_id: variantId },
    );
  }
  const updated = await c.env.DB.prepare(`SELECT * FROM product_variants WHERE id = ?`).bind(variantId).first();
  return c.json({ ok: true, variant: updated, movement_id: movementId }, 201);
});
