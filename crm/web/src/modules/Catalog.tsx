import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { api, errorMessage } from "../api";
import { Badge, EmptyState, ErrorBanner, FormError, FormSuccess, Icon, PageHeader, Panel, Spinner, StatusBadge } from "../components";
import { formatDateTime, formatMoney, movementLabel, statusLabel } from "../format";
import { useReload } from "../hooks";
import type { Category, InventoryMovement, ModuleProps, Product, Variant } from "../types";

const SIZE_OPTIONS = ["", "2", "3", "4", "5", "6", "7", "8", "10", "12", "14", "16", "0-3", "3-6", "6-9", "9-12", "12-18"];

type Tab = "products" | "movements" | "low_stock";

const EMPTY_PRODUCT = {
  category_code: "ropa_nueva",
  name: "",
  sku: "",
  description: "",
  price_bob: "",
  cost_bob: "",
  size_label: "",
  color: "",
  min_stock: "",
};

type StockForm = { movement_type: "IN" | "OUT" | "ADJUSTMENT"; quantity: string; reason: string };

export default function Catalog({ can, notify }: ModuleProps) {
  const canProductsWrite = can("products.write");
  const canInventoryWrite = can("inventory.write");

  const [tab, setTab] = useState<Tab>("products");
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [listError, setListError] = useState("");
  const [version, reload] = useReload();

  const [query, setQuery] = useState("");
  const [appliedQuery, setAppliedQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [lowFilter, setLowFilter] = useState(false);
  const listKey = `${appliedQuery}::${categoryFilter}::${lowFilter ? "1" : "0"}::${version}`;
  const [loadedListKey, setLoadedListKey] = useState<string | null>(null);
  const listLoading = loadedListKey !== listKey;

  const [movements, setMovements] = useState<InventoryMovement[]>([]);
  const movementsKey = tab === "movements" ? `movements::${version}` : null;
  const [loadedMovementsKey, setLoadedMovementsKey] = useState<string | null>(null);
  const movementsLoading = movementsKey !== null && loadedMovementsKey !== movementsKey;
  const [lowItems, setLowItems] = useState<Variant[]>([]);
  const lowKey = tab === "low_stock" ? `low::${version}` : null;
  const [loadedLowKey, setLoadedLowKey] = useState<string | null>(null);
  const lowLoading = lowKey !== null && loadedLowKey !== lowKey;
  const [auxError, setAuxError] = useState("");

  const [showCreate, setShowCreate] = useState(false);
  const [createForm, setCreateForm] = useState(EMPTY_PRODUCT);
  const [createReason, setCreateReason] = useState("");
  const [createError, setCreateError] = useState("");
  const [createSaving, setCreateSaving] = useState(false);
  const [createOk, setCreateOk] = useState("");

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<{ product: Product; movements: InventoryMovement[] } | null>(null);
  const [detailError, setDetailError] = useState("");
  const [detailVersion, reloadDetail] = useReload();
  const detailKey = selectedId ? `${selectedId}::${detailVersion}` : null;
  const [loadedDetailKey, setLoadedDetailKey] = useState<string | null>(null);
  const detailLoading = detailKey !== null && loadedDetailKey !== detailKey;

  const [editMode, setEditMode] = useState(false);
  const [editForm, setEditForm] = useState({ category_code: "", name: "", sku: "", description: "", price_bob: "", cost_bob: "", status: "active" });
  const [editReason, setEditReason] = useState("");
  const [editError, setEditError] = useState("");
  const [editOk, setEditOk] = useState("");
  const [editSaving, setEditSaving] = useState(false);

  const [variantForm, setVariantForm] = useState({ size_label: "", color: "", min_stock: "" });
  const [variantReason, setVariantReason] = useState("");
  const [variantError, setVariantError] = useState("");
  const [variantOk, setVariantOk] = useState("");
  const [variantSaving, setVariantSaving] = useState(false);

  const [variantEditId, setVariantEditId] = useState<string | null>(null);
  const [variantEditForm, setVariantEditForm] = useState({ size_label: "", color: "", min_stock: "", active: true });
  const [variantEditReason, setVariantEditReason] = useState("");
  const [variantEditError, setVariantEditError] = useState("");
  const [variantEditSaving, setVariantEditSaving] = useState(false);

  const [stockVariantId, setStockVariantId] = useState<string | null>(null);
  const [stockForm, setStockForm] = useState<StockForm>({ movement_type: "IN", quantity: "", reason: "" });
  const [stockError, setStockError] = useState("");
  const [stockSaving, setStockSaving] = useState(false);

  const [imageUrl, setImageUrl] = useState("");
  const [imageError, setImageError] = useState("");
  const [imageSaving, setImageSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;
    api<{ categories: Category[] }>("/api/categories")
      .then((res) => {
        if (!cancelled) setCategories(res.categories);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    const params = new URLSearchParams();
    if (appliedQuery.trim()) params.set("q", appliedQuery.trim());
    if (categoryFilter) params.set("category", categoryFilter);
    if (lowFilter) params.set("low_stock", "1");
    const qs = params.toString();
    api<{ products: Product[] }>(`/api/products${qs ? `?${qs}` : ""}`)
      .then((res) => {
        if (cancelled) return;
        setProducts(res.products);
        setListError("");
      })
      .catch((err) => {
        if (!cancelled) setListError(errorMessage(err));
      })
      .finally(() => {
        if (!cancelled) setLoadedListKey(listKey);
      });
    return () => {
      cancelled = true;
    };
  }, [appliedQuery, categoryFilter, lowFilter, listKey]);

  useEffect(() => {
    if (tab !== "movements") return;
    let cancelled = false;
    api<{ movements: InventoryMovement[] }>("/api/inventory/movements?limit=150")
      .then((res) => {
        if (cancelled) return;
        setMovements(res.movements);
        setAuxError("");
      })
      .catch((err) => {
        if (!cancelled) setAuxError(errorMessage(err));
      })
      .finally(() => {
        if (!cancelled && movementsKey) setLoadedMovementsKey(movementsKey);
      });
    return () => {
      cancelled = true;
    };
  }, [tab, version, movementsKey]);

  useEffect(() => {
    if (tab !== "low_stock") return;
    let cancelled = false;
    api<{ items: Variant[] }>("/api/inventory/low-stock")
      .then((res) => {
        if (cancelled) return;
        setLowItems(res.items);
        setAuxError("");
      })
      .catch((err) => {
        if (!cancelled) setAuxError(errorMessage(err));
      })
      .finally(() => {
        if (!cancelled && lowKey) setLoadedLowKey(lowKey);
      });
    return () => {
      cancelled = true;
    };
  }, [tab, version, lowKey]);

  useEffect(() => {
    if (!selectedId || !detailKey) return;
    let cancelled = false;
    api<{ product: Product; movements: InventoryMovement[] }>(`/api/products/${selectedId}`)
      .then((res) => {
        if (cancelled) return;
        setDetail(res);
        setDetailError("");
        setEditForm({
          category_code: res.product.category_code ?? "",
          name: res.product.name,
          sku: res.product.sku ?? "",
          description: res.product.description ?? "",
          price_bob: String(res.product.price_bob),
          cost_bob: res.product.cost_bob === null || res.product.cost_bob === undefined ? "" : String(res.product.cost_bob),
          status: res.product.status,
        });
      })
      .catch((err) => {
        if (!cancelled) setDetailError(errorMessage(err));
      })
      .finally(() => {
        if (!cancelled) setLoadedDetailKey(detailKey);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedId, detailKey]);

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    setCreateError("");
    setCreateOk("");
    if (!createReason.trim()) {
      setCreateError("Indica el motivo de la solicitud de alta de producto.");
      return;
    }
    setCreateSaving(true);
    try {
      const payload: Record<string, unknown> = {
        category_code: createForm.category_code,
        name: createForm.name,
        price_bob: Number(createForm.price_bob || 0),
      };
      if (createForm.sku.trim()) payload.sku = createForm.sku;
      if (createForm.description.trim()) payload.description = createForm.description;
      if (createForm.cost_bob !== "") payload.cost_bob = Number(createForm.cost_bob);
      if (createForm.size_label || createForm.color.trim() || createForm.min_stock !== "") {
        payload.variants = [
          {
            size_label: createForm.size_label || null,
            color: createForm.color,
            min_stock: Number(createForm.min_stock || 0),
          },
        ];
      }
      await api("/api/approvals/requests", {
        method: "POST",
        body: { operation_type: "product.create", payload, reason: createReason.trim() },
      });
      setCreateOk("Solicitud de alta de producto enviada. Requiere aprobación del propietario y ejecución por otro usuario autorizado.");
      setCreateForm(EMPTY_PRODUCT);
      setCreateReason("");
      setShowCreate(false);
      notify("Solicitud de aprobación creada.");
      reload();
    } catch (err) {
      setCreateError(errorMessage(err));
    } finally {
      setCreateSaving(false);
    }
  }

  async function handleEdit(e: FormEvent) {
    e.preventDefault();
    if (!selectedId || !detail) return;
    setEditError("");
    setEditOk("");
    const product = detail.product;

    const ordinary: Record<string, unknown> = {};
    const nextSku = editForm.sku.trim() ? editForm.sku : null;
    const nextDescription = editForm.description.trim() ? editForm.description : null;
    if (editForm.category_code !== (product.category_code ?? "")) ordinary.category_code = editForm.category_code;
    if (editForm.name !== product.name) ordinary.name = editForm.name;
    if (nextSku !== (product.sku ?? null)) ordinary.sku = nextSku;
    if (nextDescription !== (product.description ?? null)) ordinary.description = nextDescription;

    const sensitive: Record<string, unknown> = {};
    const nextPrice = Number(editForm.price_bob || 0);
    if (nextPrice !== Number(product.price_bob)) sensitive.price_bob = nextPrice;
    const nextCost = editForm.cost_bob === "" ? null : Number(editForm.cost_bob);
    if (nextCost !== (product.cost_bob ?? null)) sensitive.cost_bob = nextCost;
    if (editForm.status !== product.status) sensitive.status = editForm.status;

    const hasOrdinary = Object.keys(ordinary).length > 0;
    const hasSensitive = Object.keys(sensitive).length > 0;
    if (!hasOrdinary && !hasSensitive) {
      setEditError("No hay cambios para guardar.");
      return;
    }
    if (hasSensitive && !editReason.trim()) {
      setEditError("Indica el motivo de la solicitud para cambios sensibles (precio, costo o estado).");
      return;
    }

    setEditSaving(true);
    try {
      if (hasOrdinary) {
        await api(`/api/products/${selectedId}`, { method: "PATCH", body: ordinary });
      }
      if (hasSensitive) {
        await api("/api/approvals/requests", {
          method: "POST",
          body: { operation_type: "product.update", target_id: selectedId, payload: sensitive, reason: editReason.trim() },
        });
      }
      setEditMode(false);
      setEditReason("");
      const msg = hasOrdinary && hasSensitive
        ? "Cambios ordinarios guardados. Los cambios sensibles quedaron como solicitud pendiente de aprobación."
        : hasSensitive
          ? "Solicitud de aprobación creada para los cambios sensibles."
          : "Producto actualizado.";
      setEditOk(msg);
      notify(msg);
      reloadDetail();
      reload();
    } catch (err) {
      setEditError(errorMessage(err));
    } finally {
      setEditSaving(false);
    }
  }

  async function handleAddVariant(e: FormEvent) {
    e.preventDefault();
    if (!selectedId || !detail) return;
    setVariantError("");
    setVariantOk("");
    if (!variantReason.trim()) {
      setVariantError("Indica el motivo de la solicitud de alta de variante.");
      return;
    }
    setVariantSaving(true);
    try {
      await api("/api/approvals/requests", {
        method: "POST",
        body: {
          operation_type: "variant.create",
          target_id: selectedId,
          payload: {
            size_label: variantForm.size_label || null,
            color: variantForm.color,
            min_stock: Number(variantForm.min_stock || 0),
          },
          reason: variantReason.trim(),
        },
      });
      setVariantForm({ size_label: "", color: "", min_stock: "" });
      setVariantReason("");
      setVariantOk("Solicitud de alta de variante creada. Se aplicará tras la aprobación y ejecución por otro usuario autorizado.");
      notify("Solicitud de alta de variante creada.");
    } catch (err) {
      setVariantError(errorMessage(err));
    } finally {
      setVariantSaving(false);
    }
  }

  async function handleEditVariant(e: FormEvent, variantId: string) {
    e.preventDefault();
    if (!detail) return;
    setVariantEditError("");
    setVariantOk("");
    const variant = detail.product.variants.find((v) => v.id === variantId);
    if (!variant) {
      setVariantEditError("Variante no encontrada.");
      return;
    }

    const ordinary: Record<string, unknown> = {};
    const nextSize = variantEditForm.size_label || null;
    if (nextSize !== (variant.size_label ?? null)) ordinary.size_label = nextSize;
    if (variantEditForm.color !== (variant.color ?? "")) ordinary.color = variantEditForm.color;

    const sensitive: Record<string, unknown> = {};
    const nextMin = Number(variantEditForm.min_stock || 0);
    if (nextMin !== Number(variant.min_stock)) sensitive.min_stock = nextMin;
    const nextActive = variantEditForm.active ? 1 : 0;
    if (nextActive !== Number(variant.active)) sensitive.active = nextActive;

    const hasOrdinary = Object.keys(ordinary).length > 0;
    const hasSensitive = Object.keys(sensitive).length > 0;
    if (!hasOrdinary && !hasSensitive) {
      setVariantEditError("No hay cambios para guardar.");
      return;
    }
    if (hasSensitive && !variantEditReason.trim()) {
      setVariantEditError("Indica el motivo de la solicitud para cambios sensibles (stock mínimo o estado de la variante).");
      return;
    }

    setVariantEditSaving(true);
    try {
      if (hasOrdinary) {
        await api(`/api/variants/${variantId}`, { method: "PATCH", body: ordinary });
      }
      if (hasSensitive) {
        await api("/api/approvals/requests", {
          method: "POST",
          body: { operation_type: "variant.update", target_id: variantId, payload: sensitive, reason: variantEditReason.trim() },
        });
      }
      setVariantEditId(null);
      setVariantEditReason("");
      const msg = hasOrdinary && hasSensitive
        ? "Cambios ordinarios guardados. Los cambios sensibles quedaron como solicitud pendiente de aprobación."
        : hasSensitive
          ? "Solicitud de aprobación creada para los cambios sensibles de la variante."
          : "Variante actualizada.";
      setVariantOk(msg);
      notify(msg);
      reloadDetail();
      reload();
    } catch (err) {
      setVariantEditError(errorMessage(err));
    } finally {
      setVariantEditSaving(false);
    }
  }

  function openVariantEdit(v: Variant) {
    setVariantEditId(v.id);
    setVariantEditForm({
      size_label: v.size_label ?? "",
      color: v.color ?? "",
      min_stock: String(v.min_stock),
      active: Boolean(v.active),
    });
    setVariantEditReason("");
    setVariantEditError("");
    setVariantOk("");
    setStockVariantId(null);
  }

  async function handleStock(e: FormEvent, variantId: string) {
    e.preventDefault();
    setStockSaving(true);
    setStockError("");
    try {
      await api(`/api/variants/${variantId}/movements`, {
        method: "POST",
        body: {
          movement_type: stockForm.movement_type,
          quantity: stockForm.movement_type === "ADJUSTMENT" ? Number(stockForm.quantity || 0) : Number(stockForm.quantity || 0),
          reason: stockForm.reason,
        },
      });
      setStockVariantId(null);
      setStockForm({ movement_type: "IN", quantity: "", reason: "" });
      notify("Movimiento de inventario registrado.");
      reloadDetail();
      reload();
    } catch (err) {
      setStockError(errorMessage(err));
    } finally {
      setStockSaving(false);
    }
  }

  async function handleUploadImage(e: FormEvent) {
    e.preventDefault();
    if (!selectedId) return;
    const input = document.getElementById("product-image-file") as HTMLInputElement | null;
    const file = input?.files?.[0];
    if (!file) {
      setImageError("Selecciona una imagen (JPG, PNG, WEBP o GIF, máximo 5MB).");
      return;
    }
    setImageSaving(true);
    setImageError("");
    try {
      const fd = new FormData();
      fd.append("file", file);
      await api(`/api/products/${selectedId}/images`, { method: "POST", formData: fd });
      if (input) input.value = "";
      notify("Imagen subida a R2 local.");
      reloadDetail();
      reload();
    } catch (err) {
      setImageError(errorMessage(err));
    } finally {
      setImageSaving(false);
    }
  }

  async function handleAddImageUrl(e: FormEvent) {
    e.preventDefault();
    if (!selectedId) return;
    setImageSaving(true);
    setImageError("");
    try {
      await api(`/api/products/${selectedId}/images`, { method: "POST", body: { url: imageUrl } });
      setImageUrl("");
      notify("Imagen por URL agregada.");
      reloadDetail();
      reload();
    } catch (err) {
      setImageError(errorMessage(err));
    } finally {
      setImageSaving(false);
    }
  }

  // ---------- Detail view ----------
  if (selectedId) {
    const product = detail?.product ?? null;
    return (
      <div className="module">
        <PageHeader
          eyebrow="Catálogo"
          title={product ? product.name : "Producto"}
          lead={product ? `${product.category_name ?? "—"} · ${formatMoney(product.price_bob)}${product.cost_bob !== null ? ` · Costo ${formatMoney(product.cost_bob)}` : ""}` : undefined}
          actions={
            <>
              <button type="button" className="btn btn--ghost" onClick={() => { setSelectedId(null); setDetail(null); setEditMode(false); setStockVariantId(null); setVariantEditId(null); setImageError(""); setEditReason(""); setEditOk(""); setVariantReason(""); setVariantOk(""); setVariantEditReason(""); }}>
                <Icon name="back" size={16} /> Volver al catálogo
              </button>
              {canProductsWrite && product && !editMode && (
                <button type="button" className="btn btn--primary" onClick={() => { setEditMode(true); setEditError(""); setEditReason(""); setEditOk(""); }}>Editar producto</button>
              )}
            </>
          }
        />
        <ErrorBanner message={detailError} />
        <FormSuccess message={editOk} />
        {detailLoading && !detail && <Spinner />}
        {detail && product && (
          <>
            <div className="content-grid content-grid--even">
                <Panel title="Ficha del producto" eyebrow="Información">
                  {!editMode ? (
                    <dl className="detail-list">
                      <div className="detail-list__row"><dt>Estado</dt><dd><StatusBadge status={product.status === "active" ? "active" : "archived_product"} /></dd></div>
                      <div className="detail-list__row"><dt>Categoría</dt><dd>{product.category_name || "—"}</dd></div>
                      <div className="detail-list__row"><dt>SKU</dt><dd className="mono">{product.sku || "—"}</dd></div>
                      <div className="detail-list__row"><dt>Precio</dt><dd>{formatMoney(product.price_bob)}</dd></div>
                      <div className="detail-list__row"><dt>Costo</dt><dd>{product.cost_bob !== null && product.cost_bob !== undefined ? formatMoney(product.cost_bob) : "—"}</dd></div>
                      <div className="detail-list__row"><dt>Margen</dt><dd>{product.margin_bob !== null && product.margin_bob !== undefined ? formatMoney(product.margin_bob) : "—"}</dd></div>
                      <div className="detail-list__row"><dt>Descripción</dt><dd>{product.description || "—"}</dd></div>
                    </dl>
                  ) : (
                    <form className="form" onSubmit={handleEdit}>
                      <div className="form-grid">
                        <label className="field">
                          <span className="field__label">Categoría</span>
                          <select className="select" value={editForm.category_code} onChange={(e) => setEditForm({ ...editForm, category_code: e.target.value })}>
                            {categories.map((c) => <option key={c.id} value={c.code}>{c.name}</option>)}
                          </select>
                        </label>
                        <label className="field"><span className="field__label">Nombre *</span><input className="input" value={editForm.name} onChange={(e) => setEditForm({ ...editForm, name: e.target.value })} required /></label>
                        <label className="field"><span className="field__label">SKU</span><input className="input" value={editForm.sku} onChange={(e) => setEditForm({ ...editForm, sku: e.target.value })} /></label>
                        <label className="field"><span className="field__label">Precio (Bs) *</span><input className="input" type="number" min={0} step={1} value={editForm.price_bob} onChange={(e) => setEditForm({ ...editForm, price_bob: e.target.value })} required /></label>
                        <label className="field"><span className="field__label">Costo (Bs)</span><input className="input" type="number" min={0} step={1} value={editForm.cost_bob} onChange={(e) => setEditForm({ ...editForm, cost_bob: e.target.value })} /></label>
                        <label className="field">
                          <span className="field__label">Estado</span>
                          <select className="select" value={editForm.status} onChange={(e) => setEditForm({ ...editForm, status: e.target.value })}>
                            <option value="active">Activo</option>
                            <option value="archived">Archivado</option>
                          </select>
                        </label>
                      </div>
                      <label className="field"><span className="field__label">Descripción</span><textarea className="textarea" value={editForm.description} onChange={(e) => setEditForm({ ...editForm, description: e.target.value })} /></label>
                      <p className="field__hint">Los cambios ordinarios (categoría, nombre, SKU, descripción) se guardan directamente. Los cambios de precio, costo o estado se envían como solicitud de aprobación previa.</p>
                      <label className="field">
                        <span className="field__label">Motivo de la solicitud (obligatorio si cambia precio, costo o estado)</span>
                        <input className="input" value={editReason} onChange={(e) => setEditReason(e.target.value)} placeholder="Ej: ajuste de precio autorizado por política comercial" />
                      </label>
                      <FormError message={editError} />
                      <div className="form-actions">
                        <button type="submit" className="btn btn--primary" disabled={editSaving}>{editSaving ? "Guardando..." : "Guardar cambios"}</button>
                        <button type="button" className="btn btn--ghost" onClick={() => { setEditMode(false); setEditError(""); setEditReason(""); }}>Cancelar</button>
                      </div>
                    </form>
                  )}
                </Panel>

                <Panel title="Imágenes" eyebrow="Fotografías" subtitle="Subida a R2 local (binding IMAGES) o registro por URL.">
                  {product.images.length === 0 ? (
                    <EmptyState title="Sin imágenes" text="Agrega una fotografía para identificar el producto." />
                  ) : (
                    <div className="image-grid">
                      {product.images.map((img) => (
                        <figure key={img.id} className="image-card">
                          <img src={img.url ?? ""} alt={product.name} loading="lazy" />
                          <figcaption className="mono">{img.url}</figcaption>
                        </figure>
                      ))}
                    </div>
                  )}
                  {canProductsWrite && (
                    <>
                      <form className="inline-form" onSubmit={handleUploadImage}>
                        <label className="sr-only" htmlFor="product-image-file">Archivo de imagen</label>
                        <input id="product-image-file" className="input" type="file" accept="image/jpeg,image/png,image/webp,image/gif" />
                        <button type="submit" className="btn btn--ghost" disabled={imageSaving}>{imageSaving ? "Subiendo..." : "Subir imagen"}</button>
                      </form>
                      <form className="inline-form" onSubmit={handleAddImageUrl}>
                        <label className="sr-only" htmlFor="product-image-url">URL de imagen</label>
                        <input id="product-image-url" className="input" placeholder="https://..." value={imageUrl} onChange={(e) => setImageUrl(e.target.value)} required />
                        <button type="submit" className="btn btn--ghost" disabled={imageSaving}>Agregar URL</button>
                      </form>
                      <FormError message={imageError} />
                    </>
                  )}
                </Panel>
            </div>

            <div className="stack">
                <Panel title="Variantes y stock" eyebrow="Inventario" subtitle="Stock en unidades enteras; el stock se descuenta al crear una orden. Las altas de variantes y los cambios de stock mínimo o estado requieren aprobación previa; el stock se ajusta con movimientos de inventario.">
                  <FormSuccess message={variantOk} />
                  {product.variants.length === 0 ? (
                    <EmptyState title="Sin variantes" text="Agrega al menos una variante para poder vender este producto." />
                  ) : (
                    <div className="table-wrap table-wrap--flush">
                      <table className="table">
                        <thead>
                          <tr><th>Talla</th><th>Color</th><th>Código</th><th>Stock</th><th>Mín.</th><th></th></tr>
                        </thead>
                        <tbody>
                          {product.variants.map((v) => (
                            <tr key={v.id}>
                              <td>{v.size_label || "—"}</td>
                              <td>{v.color || "—"}</td>
                              <td className="mono">{v.variant_code}</td>
                              <td>
                                <Badge tone={v.stock_qty <= v.min_stock ? "warning" : v.stock_qty === 0 ? "danger" : "success"}>{v.stock_qty}</Badge>
                              </td>
                              <td>{v.min_stock}</td>
                              <td className="cell-actions">
                                {canProductsWrite && (
                                  <button type="button" className="btn btn--small btn--ghost" onClick={() => openVariantEdit(v)}>
                                    Editar variante
                                  </button>
                                )}
                                {canInventoryWrite && (
                                  <button type="button" className="btn btn--small btn--ghost" onClick={() => { setVariantEditId(null); setStockVariantId(stockVariantId === v.id ? null : v.id); setStockForm({ movement_type: "IN", quantity: "", reason: "" }); setStockError(""); }}>
                                    Ajustar stock
                                  </button>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}

                  {variantEditId && canProductsWrite && (
                    <form className="form form--boxed" onSubmit={(e) => handleEditVariant(e, variantEditId)}>
                      <p className="form__title">Editar variante</p>
                      <p className="form__subtitle">Talla y color se guardan directamente. El stock mínimo y el estado de la variante se envían como solicitud de aprobación. El stock disponible no se edita aquí; se gestiona con movimientos de inventario.</p>
                      <div className="form-grid form-grid--4">
                        <label className="field">
                          <span className="field__label">Talla</span>
                          {product.category_code === "peluches" ? (
                            <input className="input" value={variantEditForm.size_label} onChange={(e) => setVariantEditForm({ ...variantEditForm, size_label: e.target.value })} placeholder="Ej: 30 cm" />
                          ) : (
                            <select className="select" value={variantEditForm.size_label} onChange={(e) => setVariantEditForm({ ...variantEditForm, size_label: e.target.value })}>
                              {SIZE_OPTIONS.map((s) => <option key={s} value={s}>{s || "Sin talla"}</option>)}
                            </select>
                          )}
                        </label>
                        <label className="field"><span className="field__label">Color</span><input className="input" value={variantEditForm.color} onChange={(e) => setVariantEditForm({ ...variantEditForm, color: e.target.value })} /></label>
                        <label className="field"><span className="field__label">Stock mínimo</span><input className="input" type="number" min={0} step={1} value={variantEditForm.min_stock} onChange={(e) => setVariantEditForm({ ...variantEditForm, min_stock: e.target.value })} /></label>
                        <label className="checkbox-field">
                          <input type="checkbox" checked={variantEditForm.active} onChange={(e) => setVariantEditForm({ ...variantEditForm, active: e.target.checked })} />
                          <span>Variante activa</span>
                        </label>
                      </div>
                      <label className="field">
                        <span className="field__label">Motivo de la solicitud (obligatorio si cambia stock mínimo o estado)</span>
                        <input className="input" value={variantEditReason} onChange={(e) => setVariantEditReason(e.target.value)} />
                      </label>
                      <FormError message={variantEditError} />
                      <div className="form-actions">
                        <button type="submit" className="btn btn--primary" disabled={variantEditSaving}>{variantEditSaving ? "Guardando..." : "Guardar variante"}</button>
                        <button type="button" className="btn btn--ghost" onClick={() => { setVariantEditId(null); setVariantEditError(""); setVariantEditReason(""); }}>Cancelar</button>
                      </div>
                    </form>
                  )}

                  {stockVariantId && canInventoryWrite && (
                    <form className="form form--boxed" onSubmit={(e) => handleStock(e, stockVariantId)}>
                      <p className="form__title">Movimiento de inventario</p>
                      <div className="form-grid">
                        <label className="field">
                          <span className="field__label">Tipo</span>
                          <select className="select" value={stockForm.movement_type} onChange={(e) => setStockForm({ ...stockForm, movement_type: e.target.value as StockForm["movement_type"] })}>
                            <option value="IN">Entrada</option>
                            <option value="OUT">Salida</option>
                            <option value="ADJUSTMENT">Ajuste (stock final)</option>
                          </select>
                        </label>
                        <label className="field">
                          <span className="field__label">{stockForm.movement_type === "ADJUSTMENT" ? "Stock final *" : "Cantidad *"}</span>
                          <input className="input" type="number" min={stockForm.movement_type === "ADJUSTMENT" ? 0 : 1} step={1} value={stockForm.quantity} onChange={(e) => setStockForm({ ...stockForm, quantity: e.target.value })} required />
                        </label>
                      </div>
                      <label className="field">
                        <span className="field__label">Motivo</span>
                        <input className="input" value={stockForm.reason} onChange={(e) => setStockForm({ ...stockForm, reason: e.target.value })} placeholder="Conteo físico, devolución, merma..." />
                      </label>
                      <FormError message={stockError} />
                      <div className="form-actions">
                        <button type="submit" className="btn btn--primary" disabled={stockSaving}>{stockSaving ? "Registrando..." : "Registrar movimiento"}</button>
                        <button type="button" className="btn btn--ghost" onClick={() => setStockVariantId(null)}>Cancelar</button>
                      </div>
                    </form>
                  )}

                  {canProductsWrite && (
                    <form className="form form--boxed" onSubmit={handleAddVariant}>
                      <p className="form__title">Solicitar alta de variante</p>
                      <p className="form__subtitle">El alta requiere aprobación previa del propietario y ejecución por otro usuario autorizado. El stock inicial se registra después con un movimiento de inventario.</p>
                      <div className="form-grid form-grid--3">
                        <label className="field">
                          <span className="field__label">Talla</span>
                          {product.category_code === "peluches" ? (
                            <input className="input" value={variantForm.size_label} onChange={(e) => setVariantForm({ ...variantForm, size_label: e.target.value })} placeholder="Ej: 30 cm" />
                          ) : (
                            <select className="select" value={variantForm.size_label} onChange={(e) => setVariantForm({ ...variantForm, size_label: e.target.value })}>
                              {SIZE_OPTIONS.map((s) => <option key={s} value={s}>{s || "Sin talla"}</option>)}
                            </select>
                          )}
                        </label>
                        <label className="field"><span className="field__label">Color</span><input className="input" value={variantForm.color} onChange={(e) => setVariantForm({ ...variantForm, color: e.target.value })} /></label>
                        <label className="field"><span className="field__label">Stock mínimo</span><input className="input" type="number" min={0} step={1} value={variantForm.min_stock} onChange={(e) => setVariantForm({ ...variantForm, min_stock: e.target.value })} /></label>
                      </div>
                      <label className="field">
                        <span className="field__label">Motivo de la solicitud *</span>
                        <input className="input" value={variantReason} onChange={(e) => setVariantReason(e.target.value)} required />
                      </label>
                      <FormError message={variantError} />
                      <div className="form-actions">
                        <button type="submit" className="btn btn--ghost" disabled={variantSaving}>{variantSaving ? "Enviando..." : "Solicitar alta de variante"}</button>
                      </div>
                    </form>
                  )}
                </Panel>

                <Panel title="Movimientos del producto" eyebrow="Kardex" subtitle="Últimos 100 movimientos registrados para este producto.">
                  {detail.movements.length === 0 ? (
                    <EmptyState title="Sin movimientos" />
                  ) : (
                    <div className="table-wrap table-wrap--flush">
                      <table className="table">
                        <thead>
                          <tr><th>Fecha</th><th>Tipo</th><th>Variante</th><th>Cant.</th><th>Antes</th><th>Después</th><th>Motivo</th></tr>
                        </thead>
                        <tbody>
                          {detail.movements.map((m) => (
                            <tr key={m.id}>
                              <td>{formatDateTime(m.created_at)}</td>
                              <td>{movementLabel(m.movement_type)}</td>
                              <td className="mono">{[m.size_label, m.color, m.variant_code].filter(Boolean).join(" / ") || "—"}</td>
                              <td>{m.signed_quantity > 0 ? `+${m.signed_quantity}` : m.signed_quantity}</td>
                              <td>{m.previous_stock}</td>
                              <td>{m.new_stock}</td>
                              <td>{m.reason || "—"}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </Panel>
            </div>
          </>
        )}
      </div>
    );
  }

  // ---------- List view ----------
  return (
    <div className="module">
      <PageHeader
        eyebrow="Catálogo"
        title="Productos e inventario"
        lead="Categorías ropa seleccionada, ropa nueva y peluches. Tallas permitidas por categoría; stock y mínimos por variante."
        actions={canProductsWrite && (
          <button type="button" className="btn btn--primary" onClick={() => { setShowCreate((v) => !v); setCreateError(""); setCreateOk(""); }}>
            <Icon name="plus" size={16} /> {showCreate ? "Cerrar formulario" : "Solicitar nuevo producto"}
          </button>
        )}
      />

      <FormSuccess message={createOk} />

      {showCreate && canProductsWrite && (
        <Panel title="Solicitar alta de producto" eyebrow="Aprobación previa" className="panel--form">
          <p className="field__hint">Toda alta de producto requiere aprobación previa del propietario y ejecución por un usuario autorizado distinto. El stock inicial no forma parte de la solicitud: se registra después con un movimiento de inventario (inventory.write).</p>
          <form className="form" onSubmit={handleCreate}>
            <div className="form-grid form-grid--3">
              <label className="field">
                <span className="field__label">Categoría *</span>
                <select className="select" value={createForm.category_code} onChange={(e) => setCreateForm({ ...createForm, category_code: e.target.value })}>
                  {categories.map((c) => <option key={c.id} value={c.code}>{c.name}</option>)}
                </select>
              </label>
              <label className="field"><span className="field__label">Nombre *</span><input className="input" value={createForm.name} onChange={(e) => setCreateForm({ ...createForm, name: e.target.value })} required /></label>
              <label className="field"><span className="field__label">SKU</span><input className="input" value={createForm.sku} onChange={(e) => setCreateForm({ ...createForm, sku: e.target.value })} /></label>
              <label className="field"><span className="field__label">Precio (Bs) *</span><input className="input" type="number" min={0} step={1} value={createForm.price_bob} onChange={(e) => setCreateForm({ ...createForm, price_bob: e.target.value })} required /></label>
              <label className="field"><span className="field__label">Costo (Bs)</span><input className="input" type="number" min={0} step={1} value={createForm.cost_bob} onChange={(e) => setCreateForm({ ...createForm, cost_bob: e.target.value })} /></label>
              <label className="field"><span className="field__label">Descripción</span><input className="input" value={createForm.description} onChange={(e) => setCreateForm({ ...createForm, description: e.target.value })} /></label>
            </div>
            <p className="form__subtitle">Primera variante (opcional, puedes agregar más después)</p>
            <div className="form-grid form-grid--3">
              <label className="field">
                <span className="field__label">Talla</span>
                {createForm.category_code === "peluches" ? (
                  <input className="input" value={createForm.size_label} onChange={(e) => setCreateForm({ ...createForm, size_label: e.target.value })} placeholder="Ej: 30 cm" />
                ) : (
                  <select className="select" value={createForm.size_label} onChange={(e) => setCreateForm({ ...createForm, size_label: e.target.value })}>
                    {SIZE_OPTIONS.map((s) => <option key={s} value={s}>{s || "Sin talla"}</option>)}
                  </select>
                )}
              </label>
              <label className="field"><span className="field__label">Color</span><input className="input" value={createForm.color} onChange={(e) => setCreateForm({ ...createForm, color: e.target.value })} /></label>
              <label className="field"><span className="field__label">Stock mínimo</span><input className="input" type="number" min={0} step={1} value={createForm.min_stock} onChange={(e) => setCreateForm({ ...createForm, min_stock: e.target.value })} /></label>
            </div>
            <label className="field">
              <span className="field__label">Motivo de la solicitud *</span>
              <input className="input" value={createReason} onChange={(e) => setCreateReason(e.target.value)} required />
            </label>
            <FormError message={createError} />
            <div className="form-actions">
              <button type="submit" className="btn btn--primary" disabled={createSaving}>{createSaving ? "Enviando..." : "Enviar solicitud de alta"}</button>
              <button type="button" className="btn btn--ghost" onClick={() => { setShowCreate(false); setCreateForm(EMPTY_PRODUCT); setCreateReason(""); setCreateError(""); }}>Cancelar</button>
            </div>
          </form>
        </Panel>
      )}

      <div className="tab-bar" role="tablist" aria-label="Secciones de catálogo">
        <button type="button" role="tab" aria-selected={tab === "products"} className={`tab ${tab === "products" ? "tab--active" : ""}`} onClick={() => setTab("products")}>Productos</button>
        <button type="button" role="tab" aria-selected={tab === "low_stock"} className={`tab ${tab === "low_stock" ? "tab--active" : ""}`} onClick={() => setTab("low_stock")}>Stock bajo</button>
        <button type="button" role="tab" aria-selected={tab === "movements"} className={`tab ${tab === "movements" ? "tab--active" : ""}`} onClick={() => setTab("movements")}>Movimientos</button>
      </div>

      {tab === "products" && (
        <Panel
          title="Productos"
          eyebrow="Listado"
          actions={
            <form className="search-form" onSubmit={(e) => { e.preventDefault(); setAppliedQuery(query.trim()); }}>
              <label className="sr-only" htmlFor="product-search">Buscar producto</label>
              <input id="product-search" className="input" placeholder="Nombre, SKU o descripción" value={query} onChange={(e) => setQuery(e.target.value)} />
              <label className="sr-only" htmlFor="product-category">Filtrar categoría</label>
              <select id="product-category" className="select" value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)}>
                <option value="">Todas las categorías</option>
                {categories.map((c) => <option key={c.id} value={c.code}>{c.name}</option>)}
              </select>
              <label className="checkbox-field">
                <input type="checkbox" checked={lowFilter} onChange={(e) => setLowFilter(e.target.checked)} />
                <span>Solo stock bajo</span>
              </label>
              <button type="submit" className="btn btn--ghost"><Icon name="search" size={16} /> Buscar</button>
            </form>
          }
        >
          <ErrorBanner message={listError} />
          {listLoading ? (
            <Spinner label="Cargando productos..." />
          ) : products.length === 0 ? (
            <EmptyState title="Sin productos" text="No se encontraron productos con los filtros actuales." />
          ) : (
            <div className="table-wrap table-wrap--flush">
              <table className="table">
                <thead>
                  <tr><th>Producto</th><th>Categoría</th><th>Precio</th><th>Variantes</th><th>Stock total</th><th>Estado</th><th></th></tr>
                </thead>
                <tbody>
                  {products.map((p) => {
                    const totalStock = p.variants.reduce((sum, v) => sum + Number(v.stock_qty), 0);
                    const hasLow = p.variants.some((v) => v.stock_qty <= v.min_stock);
                    return (
                      <tr key={p.id}>
                        <td>
                          <span className="cell-strong">{p.name}</span>
                          {p.sku && <span className="cell-sub mono">{p.sku}</span>}
                        </td>
                        <td>{p.category_name || "—"}</td>
                        <td>{formatMoney(p.price_bob)}</td>
                        <td>{p.variants.length}</td>
                        <td><Badge tone={totalStock === 0 ? "danger" : hasLow ? "warning" : "success"}>{totalStock}</Badge></td>
                        <td><StatusBadge status={p.status === "active" ? "active" : "archived_product"} /></td>
                        <td className="cell-actions">
                          <button type="button" className="btn btn--small btn--ghost" onClick={() => { setDetail(null); reloadDetail(); setSelectedId(p.id); setDetailError(""); setEditError(""); }}>Ver ficha</button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </Panel>
      )}

      {tab === "low_stock" && (
        <Panel title="Variantes con stock bajo" eyebrow="Alertas" subtitle="Variantes activas cuyo stock es menor o igual al mínimo configurado.">
          <ErrorBanner message={auxError} />
          {lowLoading ? (
            <Spinner label="Cargando stock bajo..." />
          ) : lowItems.length === 0 ? (
            <EmptyState title="Sin alertas de stock" text="Ninguna variante está en o por debajo de su mínimo." />
          ) : (
            <div className="table-wrap table-wrap--flush">
              <table className="table">
                <thead>
                  <tr><th>Producto</th><th>Variante</th><th>Stock</th><th>Mínimo</th><th>Estado</th></tr>
                </thead>
                <tbody>
                  {lowItems.map((v) => (
                    <tr key={v.id}>
                      <td>{v.product_name || "—"}</td>
                      <td className="mono">{[v.size_label, v.color, v.variant_code].filter(Boolean).join(" / ")}</td>
                      <td><Badge tone={v.stock_qty === 0 ? "danger" : "warning"}>{v.stock_qty}</Badge></td>
                      <td>{v.min_stock}</td>
                      <td>{statusLabel(v.stock_qty === 0 ? "blocked" : "warning")}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Panel>
      )}

      {tab === "movements" && (
        <Panel title="Movimientos de inventario" eyebrow="Kardex general" subtitle="Entradas, salidas, ajustes, ventas y liberaciones.">
          <ErrorBanner message={auxError} />
          {movementsLoading ? (
            <Spinner label="Cargando movimientos..." />
          ) : movements.length === 0 ? (
            <EmptyState title="Sin movimientos" />
          ) : (
            <div className="table-wrap table-wrap--flush">
              <table className="table">
                <thead>
                  <tr><th>Fecha</th><th>Tipo</th><th>Producto</th><th>Variante</th><th>Cant.</th><th>Antes</th><th>Después</th><th>Motivo</th></tr>
                </thead>
                <tbody>
                  {movements.map((m) => (
                    <tr key={m.id}>
                      <td>{formatDateTime(m.created_at)}</td>
                      <td>{movementLabel(m.movement_type)}</td>
                      <td>{m.product_name || "—"}</td>
                      <td className="mono">{[m.size_label, m.color, m.variant_code].filter(Boolean).join(" / ") || "—"}</td>
                      <td>{m.signed_quantity > 0 ? `+${m.signed_quantity}` : m.signed_quantity}</td>
                      <td>{m.previous_stock}</td>
                      <td>{m.new_stock}</td>
                      <td>{m.reason || "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Panel>
      )}
    </div>
  );
}
