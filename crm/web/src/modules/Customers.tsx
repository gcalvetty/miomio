import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { ApiClientError, api, errorMessage } from "../api";
import { EmptyState, ErrorBanner, FormError, FormSuccess, Icon, PageHeader, Panel, Spinner, StatusBadge } from "../components";
import { useReload } from "../hooks";
import { formatDate, formatDateTime, formatMoney, fullName, methodLabel, orderChannelLabel } from "../format";
import type { Customer, ModuleProps, Order, OrderDetail } from "../types";

type CustomerForm = {
  ci: string;
  first_name: string;
  last_name: string;
  phone: string;
  phone_secondary: string;
  email: string;
  nit: string;
};

const EMPTY_FORM: CustomerForm = {
  ci: "",
  first_name: "",
  last_name: "",
  phone: "",
  phone_secondary: "",
  email: "",
  nit: "",
};

export default function Customers({ can, notify }: ModuleProps) {
  const [query, setQuery] = useState("");
  const [appliedQuery, setAppliedQuery] = useState("");
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [listError, setListError] = useState("");
  const [version, reload] = useReload();
  const listKey = `${appliedQuery}::${version}`;
  const [loadedListKey, setLoadedListKey] = useState<string | null>(null);
  const listLoading = loadedListKey !== listKey;

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<{ customer: Customer; orders: Order[] } | null>(null);
  const [detailError, setDetailError] = useState("");
  const [detailVersion, reloadDetail] = useReload();
  const detailKey = selectedId ? `${selectedId}::${detailVersion}` : null;
  const [loadedDetailKey, setLoadedDetailKey] = useState<string | null>(null);
  const detailLoading = detailKey !== null && loadedDetailKey !== detailKey;

  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [orderDetail, setOrderDetail] = useState<OrderDetail | null>(null);
  const [orderError, setOrderError] = useState("");
  const [orderVersion, reloadOrder] = useReload();
  const orderKey = selectedId && selectedOrderId ? `${selectedId}::${selectedOrderId}::${orderVersion}` : null;
  const [loadedOrderKey, setLoadedOrderKey] = useState<string | null>(null);
  const orderLoading = orderKey !== null && loadedOrderKey !== orderKey;

  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState<CustomerForm>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const [formOk, setFormOk] = useState("");
  const [dupPhone, setDupPhone] = useState<{ message: string; existing?: { ci?: string; name?: string } } | null>(null);

  const [editMode, setEditMode] = useState(false);
  const [editForm, setEditForm] = useState<CustomerForm>(EMPTY_FORM);
  const [editStatus, setEditStatus] = useState("active");
  const [editError, setEditError] = useState("");
  const [editSaving, setEditSaving] = useState(false);

  const canWrite = can("customers.write");
  const canReadSales = can("sales.read");

  useEffect(() => {
    let cancelled = false;
    api<{ customers: Customer[] }>(`/api/customers?q=${encodeURIComponent(appliedQuery)}`)
      .then((res) => {
        if (cancelled) return;
        setCustomers(res.customers);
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
  }, [appliedQuery, listKey]);

  useEffect(() => {
    if (!selectedId) return;
    let cancelled = false;
    Promise.all([
      api<{ customer: Customer }>(`/api/customers/${selectedId}`),
      api<{ orders: Order[] }>(`/api/customers/${selectedId}/orders`),
    ])
      .then(([c, o]) => {
        if (cancelled) return;
        setDetail({ customer: c.customer, orders: o.orders });
        setDetailError("");
        setEditForm({
          ci: c.customer.ci,
          first_name: c.customer.first_name,
          last_name: c.customer.last_name,
          phone: c.customer.phone,
          phone_secondary: c.customer.phone_secondary ?? "",
          email: c.customer.email ?? "",
          nit: c.customer.nit ?? "",
        });
        setEditStatus(c.customer.status);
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

  useEffect(() => {
    if (!selectedId || !selectedOrderId || !orderKey) return;
    let cancelled = false;
    api<OrderDetail>(`/api/customers/${selectedId}/orders/${selectedOrderId}`)
      .then((res) => {
        if (cancelled) return;
        if (res.order.customer_id !== selectedId) {
          setOrderDetail(null);
          setOrderError("La orden no pertenece al cliente seleccionado.");
          return;
        }
        setOrderDetail(res);
        setOrderError("");
      })
      .catch((err) => {
        if (cancelled) return;
        setOrderDetail(null);
        setOrderError(errorMessage(err));
      })
      .finally(() => {
        if (!cancelled) setLoadedOrderKey(orderKey);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedId, selectedOrderId, orderKey]);

  function openOrderDetail(orderId: string) {
    setOrderDetail(null);
    setOrderError("");
    setSelectedOrderId(orderId);
    reloadOrder();
  }

  function backToCustomer() {
    setSelectedOrderId(null);
    setOrderDetail(null);
    setOrderError("");
    reloadDetail();
  }

  function updateField<K extends keyof CustomerForm>(key: K, value: string) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  async function handleCreate(e: FormEvent, confirmShared = false) {
    e.preventDefault();
    setSaving(true);
    setFormError("");
    setFormOk("");
    setDupPhone(null);
    try {
      const payload: Record<string, unknown> = {
        ci: form.ci,
        first_name: form.first_name,
        last_name: form.last_name,
        phone: form.phone,
      };
      if (form.phone_secondary.trim()) payload.phone_secondary = form.phone_secondary;
      if (form.email.trim()) payload.email = form.email;
      if (form.nit.trim()) payload.nit = form.nit;
      if (confirmShared) payload.confirm_shared_phone = true;
      const res = await api<{ customer: Customer }>("/api/customers", { method: "POST", body: payload });
      setForm(EMPTY_FORM);
      setShowCreate(false);
      setFormOk(`Cliente creado: ${fullName(res.customer.first_name, res.customer.last_name)} (CI ${res.customer.ci}).`);
      notify("Cliente registrado correctamente.");
      reload();
      setSelectedOrderId(null);
      setOrderDetail(null);
      setOrderError("");
      setDetail(null);
      setSelectedId(res.customer.id);
    } catch (err) {
      if (err instanceof ApiClientError && err.code === "DUPLICATE_PHONE") {
        const data = err.data as { existing?: { ci?: string; name?: string } } | undefined;
        setDupPhone({ message: err.message, existing: data?.existing });
      } else {
        setFormError(errorMessage(err));
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleUpdate(e: FormEvent) {
    e.preventDefault();
    if (!selectedId) return;
    setEditSaving(true);
    setEditError("");
    try {
      const payload: Record<string, unknown> = { status: editStatus };
      if (editForm.ci.trim()) payload.ci = editForm.ci;
      if (editForm.first_name.trim()) payload.first_name = editForm.first_name;
      if (editForm.last_name.trim()) payload.last_name = editForm.last_name;
      if (editForm.phone.trim()) payload.phone = editForm.phone;
      payload.phone_secondary = editForm.phone_secondary.trim();
      payload.email = editForm.email.trim();
      payload.nit = editForm.nit.trim();
      await api(`/api/customers/${selectedId}`, { method: "PATCH", body: payload });
      setEditMode(false);
      notify("Cliente actualizado.");
      reloadDetail();
      reload();
    } catch (err) {
      setEditError(errorMessage(err));
    } finally {
      setEditSaving(false);
    }
  }

  if (selectedId && selectedOrderId) {
    const loadedOrder = orderDetail?.order ?? null;
    const mismatched = !!loadedOrder && loadedOrder.customer_id !== selectedId;
    const order = mismatched ? null : loadedOrder;
    const remaining = order ? Number(order.total_bob) - Number(order.amount_paid_verified_bob) - Number(order.amount_pending_bob) : 0;
    const customerName = order
      ? fullName(order.customer_first_name, order.customer_last_name)
      : detail
        ? fullName(detail.customer.first_name, detail.customer.last_name)
        : "Cliente";
    return (
      <div className="module">
        <PageHeader
          eyebrow="Clientes · Historial de órdenes"
          title={order ? `Orden ${order.order_number}` : "Detalle de orden"}
          lead={order ? `${customerName} · CI ${order.customer_ci ?? detail?.customer.ci ?? "—"} · ${formatDateTime(order.created_at)}` : undefined}
          actions={
            <button type="button" className="btn btn--ghost" onClick={backToCustomer}>
              <Icon name="back" size={16} /> Volver a ficha del cliente
            </button>
          }
        />
        <ErrorBanner message={orderError || (mismatched ? "La orden no pertenece al cliente seleccionado." : "")} />
        {orderLoading && !orderDetail && <Spinner label="Cargando orden..." />}
        {orderDetail && order && !mismatched && (
          <div className="content-grid">
            <div className="stack">
              <Panel title="Resumen de la orden" eyebrow="Estado">
                <dl className="detail-list">
                  <div className="detail-list__row"><dt>Número de orden</dt><dd className="mono">{order.order_number}</dd></div>
                  <div className="detail-list__row"><dt>Cliente</dt><dd>{fullName(order.customer_first_name, order.customer_last_name)} · CI {order.customer_ci ?? "—"}</dd></div>
                  <div className="detail-list__row"><dt>Fecha</dt><dd>{formatDateTime(order.created_at)}</dd></div>
                  <div className="detail-list__row"><dt>Estado</dt><dd><StatusBadge status={order.status} /></dd></div>
                  <div className="detail-list__row"><dt>Canal</dt><dd>{orderChannelLabel(order.channel)}</dd></div>
                  <div className="detail-list__row"><dt>Tipo de retención</dt><dd>{order.hold_type === "reservation" ? "Reserva (24 h, anticipo 60%)" : "Selección (15 min)"}</dd></div>
                  <div className="detail-list__row"><dt>Responsable de la operación</dt><dd>{order.created_by_name || "No registrado"}</dd></div>
                  <div className="detail-list__row"><dt>Subtotal</dt><dd>{formatMoney(order.subtotal_bob)}</dd></div>
                  <div className="detail-list__row"><dt>Descuento</dt><dd>{formatMoney(order.discount_bob)}</dd></div>
                  <div className="detail-list__row"><dt>Total</dt><dd><strong>{formatMoney(order.total_bob)}</strong></dd></div>
                  <div className="detail-list__row"><dt>Pagado verificado</dt><dd>{formatMoney(order.amount_paid_verified_bob)}</dd></div>
                  <div className="detail-list__row"><dt>Pendiente de verificación</dt><dd>{formatMoney(order.amount_pending_bob)}</dd></div>
                  <div className="detail-list__row"><dt>Saldo pendiente</dt><dd><strong>{formatMoney(remaining)}</strong></dd></div>
                  {order.expires_at && !["paid", "fulfilled", "cancelled", "expired"].includes(order.status) && (
                    <div className="detail-list__row"><dt>Vence</dt><dd>{formatDateTime(order.expires_at)}</dd></div>
                  )}
                  {order.cancelled_at && <div className="detail-list__row"><dt>Cancelada</dt><dd>{formatDateTime(order.cancelled_at)}</dd></div>}
                  {order.cancellation_reason && <div className="detail-list__row"><dt>Motivo de cancelación</dt><dd>{order.cancellation_reason}</dd></div>}
                  {orderDetail.coupon && (
                    <div className="detail-list__row"><dt>Cupón aplicado</dt><dd className="mono">{orderDetail.coupon.code} (-{formatMoney(orderDetail.coupon.remaining_amount_bob + order.discount_bob)})</dd></div>
                  )}
                  {order.notes && <div className="detail-list__row"><dt>Notas</dt><dd>{order.notes}</dd></div>}
                </dl>
              </Panel>

              <Panel title="Productos" eyebrow="Detalle" subtitle={`${orderDetail.items.length} línea(s).`}>
                {orderDetail.items.length === 0 ? (
                  <EmptyState title="Sin productos registrados" />
                ) : (
                  <div className="table-wrap table-wrap--flush">
                    <table className="table">
                      <thead>
                        <tr><th>Producto</th><th>Variante</th><th>Precio</th><th>Cant.</th><th>Total</th></tr>
                      </thead>
                      <tbody>
                        {orderDetail.items.map((it) => (
                          <tr key={it.id}>
                            <td>{it.product_name_snapshot}</td>
                            <td className="mono">{it.variant_label_snapshot || "—"}</td>
                            <td>{formatMoney(it.unit_price_bob)}</td>
                            <td>{it.quantity}</td>
                            <td>{formatMoney(it.line_total_bob)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </Panel>
            </div>

            <div className="stack">
              <Panel title="Pagos y abonos" eyebrow="Cobros" subtitle="Pagos registrados en efectivo o QR con su estado de verificación.">
                {orderDetail.payments.length === 0 ? (
                  <EmptyState title="Sin pagos registrados" text="Esta orden no tiene pagos ni abonos registrados." />
                ) : (
                  <ul className="module-list">
                    {orderDetail.payments.map((p) => (
                      <li key={p.id} className="module-list__item">
                        <div className="module-list__button module-list__button--static">
                          <span className="module-list__content">
                            <span className="module-list__name">{formatMoney(p.amount_bob)} · {methodLabel(p.method)} <StatusBadge status={p.status} /></span>
                            <span className="module-list__desc">
                              {formatDateTime(p.created_at)}
                              {p.verified_at ? ` · Verificado ${formatDateTime(p.verified_at)}` : ""}
                            </span>
                            <span className="cell-sub">
                              {p.reference_code ? `Ref: ${p.reference_code}` : p.notes ? `Nota: ${p.notes}` : "Sin referencia"}
                              {` · Registró: ${p.created_by_name || "No registrado"}`}
                              {p.verified_by_name ? ` · Verificó: ${p.verified_by_name}` : ""}
                            </span>
                          </span>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </Panel>
            </div>
          </div>
        )}
      </div>
    );
  }

  if (selectedId) {
    return (
      <div className="module">
        <PageHeader
          eyebrow="Clientes"
          title={detail ? fullName(detail.customer.first_name, detail.customer.last_name) : "Ficha de cliente"}
          lead={detail ? `CI ${detail.customer.ci} · Registrado el ${formatDate(detail.customer.created_at)}` : undefined}
          actions={
            <>
              <button type="button" className="btn btn--ghost" onClick={() => { setSelectedId(null); setDetail(null); setSelectedOrderId(null); setOrderDetail(null); setOrderError(""); setEditMode(false); setEditError(""); }}>
                <Icon name="back" size={16} /> Volver al listado
              </button>
              {canWrite && detail && !editMode && (
                <button type="button" className="btn btn--primary" onClick={() => setEditMode(true)}>Editar cliente</button>
              )}
            </>
          }
        />
        <ErrorBanner message={detailError} />
        {detailLoading && !detail && <Spinner />}
        {detail && (
          <div className="content-grid">
            <div className="stack">
              <Panel title="Datos del cliente" eyebrow="Información">
                {!editMode ? (
                  <dl className="detail-list">
                    <div className="detail-list__row"><dt>CI</dt><dd className="mono">{detail.customer.ci}</dd></div>
                    <div className="detail-list__row"><dt>Nombre</dt><dd>{detail.customer.first_name} {detail.customer.last_name}</dd></div>
                    <div className="detail-list__row"><dt>Teléfono</dt><dd>{detail.customer.phone}</dd></div>
                    <div className="detail-list__row"><dt>Teléfono secundario</dt><dd>{detail.customer.phone_secondary || "—"}</dd></div>
                    <div className="detail-list__row"><dt>Email</dt><dd>{detail.customer.email || "—"}</dd></div>
                    <div className="detail-list__row"><dt>NIT</dt><dd>{detail.customer.nit || "—"}</dd></div>
                    <div className="detail-list__row"><dt>Estado</dt><dd><StatusBadge status={detail.customer.status} /></dd></div>
                    <div className="detail-list__row"><dt>Actualizado</dt><dd>{formatDateTime(detail.customer.updated_at)}</dd></div>
                  </dl>
                ) : (
                  <form className="form" onSubmit={handleUpdate}>
                    <div className="form-grid">
                      <label className="field"><span className="field__label">CI *</span><input className="input" value={editForm.ci} onChange={(e) => setEditForm({ ...editForm, ci: e.target.value })} required /></label>
                      <label className="field"><span className="field__label">Teléfono *</span><input className="input" value={editForm.phone} onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })} required /></label>
                      <label className="field"><span className="field__label">Nombres *</span><input className="input" value={editForm.first_name} onChange={(e) => setEditForm({ ...editForm, first_name: e.target.value })} required /></label>
                      <label className="field"><span className="field__label">Apellidos *</span><input className="input" value={editForm.last_name} onChange={(e) => setEditForm({ ...editForm, last_name: e.target.value })} required /></label>
                      <label className="field"><span className="field__label">Teléfono secundario</span><input className="input" value={editForm.phone_secondary} onChange={(e) => setEditForm({ ...editForm, phone_secondary: e.target.value })} /></label>
                      <label className="field"><span className="field__label">Email</span><input className="input" type="email" value={editForm.email} onChange={(e) => setEditForm({ ...editForm, email: e.target.value })} /></label>
                      <label className="field"><span className="field__label">NIT</span><input className="input" value={editForm.nit} onChange={(e) => setEditForm({ ...editForm, nit: e.target.value })} /></label>
                      <label className="field">
                        <span className="field__label">Estado</span>
                        <select className="select" value={editStatus} onChange={(e) => setEditStatus(e.target.value)}>
                          <option value="active">Activo</option>
                          <option value="inactive">Inactivo</option>
                          <option value="blocked">Bloqueado</option>
                        </select>
                      </label>
                    </div>
                    <FormError message={editError} />
                    <div className="form-actions">
                      <button type="submit" className="btn btn--primary" disabled={editSaving}>{editSaving ? "Guardando..." : "Guardar cambios"}</button>
                      <button type="button" className="btn btn--ghost" onClick={() => { setEditMode(false); setEditError(""); }}>Cancelar</button>
                    </div>
                  </form>
                )}
              </Panel>
            </div>

            <div className="stack">
              <Panel
                title="Órdenes del cliente"
                eyebrow="Historial"
                subtitle={`${detail.orders.length} orden(es) registradas.${canReadSales && detail.orders.length > 0 ? " Selecciona un número de orden para abrir su detalle." : ""}`}
              >
                {detail.orders.length === 0 ? (
                  <EmptyState title="Sin órdenes" text="Este cliente todavía no tiene ventas registradas." />
                ) : (
                  <div className="table-wrap table-wrap--flush">
                    <table className="table">
                      <thead>
                        <tr><th>Orden</th><th>Estado</th><th>Total</th><th>Pagado</th><th>Fecha</th></tr>
                      </thead>
                      <tbody>
                        {detail.orders.map((o) => (
                          <tr key={o.id}>
                            <td>
                              {canReadSales ? (
                                <button
                                  type="button"
                                  className="link-btn mono"
                                  onClick={() => openOrderDetail(o.id)}
                                  aria-label={`Ver detalle de la orden ${o.order_number}`}
                                >
                                  {o.order_number}
                                </button>
                              ) : (
                                <span className="mono">{o.order_number}</span>
                              )}
                            </td>
                            <td><StatusBadge status={o.status} /></td>
                            <td>{formatMoney(o.total_bob)}</td>
                            <td>{formatMoney(o.amount_paid_verified_bob)}</td>
                            <td>{formatDateTime(o.created_at)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </Panel>
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="module">
      <PageHeader
        eyebrow="Clientes"
        title="Directorio de clientes"
        lead="Registro con CI obligatoria y única. El teléfono duplicado requiere confirmación administrativa."
        actions={canWrite && (
          <button type="button" className="btn btn--primary" onClick={() => { setShowCreate((v) => !v); setFormError(""); setDupPhone(null); }}>
            <Icon name="plus" size={16} /> {showCreate ? "Cerrar formulario" : "Nuevo cliente"}
          </button>
        )}
      />

      <FormSuccess message={formOk} />

      {showCreate && canWrite && (
        <Panel title="Registrar cliente" eyebrow="Alta" className="panel--form">
          <form className="form" onSubmit={(e) => handleCreate(e)}>
            <div className="form-grid form-grid--3">
              <label className="field"><span className="field__label">CI *</span><input className="input" value={form.ci} onChange={(e) => updateField("ci", e.target.value)} required placeholder="Ej: 12345678" /></label>
              <label className="field"><span className="field__label">Nombres *</span><input className="input" value={form.first_name} onChange={(e) => updateField("first_name", e.target.value)} required /></label>
              <label className="field"><span className="field__label">Apellidos *</span><input className="input" value={form.last_name} onChange={(e) => updateField("last_name", e.target.value)} required /></label>
              <label className="field"><span className="field__label">Teléfono *</span><input className="input" value={form.phone} onChange={(e) => updateField("phone", e.target.value)} required /></label>
              <label className="field"><span className="field__label">Teléfono secundario</span><input className="input" value={form.phone_secondary} onChange={(e) => updateField("phone_secondary", e.target.value)} /></label>
              <label className="field"><span className="field__label">Email</span><input className="input" type="email" value={form.email} onChange={(e) => updateField("email", e.target.value)} /></label>
              <label className="field"><span className="field__label">NIT</span><input className="input" value={form.nit} onChange={(e) => updateField("nit", e.target.value)} /></label>
            </div>
            <FormError message={formError} />
            {dupPhone && (
              <div className="confirm-box" role="alert">
                <p><strong>{dupPhone.message}.</strong>{dupPhone.existing ? ` Coincide con ${dupPhone.existing.name ?? "otro cliente"} (CI ${dupPhone.existing.ci ?? "—"}).` : ""}</p>
                <button type="button" className="btn btn--warning" disabled={saving} onClick={(e) => handleCreate(e, true)}>
                  Confirmar teléfono compartido y registrar
                </button>
              </div>
            )}
            <div className="form-actions">
              <button type="submit" className="btn btn--primary" disabled={saving}>{saving ? "Guardando..." : "Guardar cliente"}</button>
              <button type="button" className="btn btn--ghost" onClick={() => { setShowCreate(false); setForm(EMPTY_FORM); setFormError(""); setDupPhone(null); }}>Cancelar</button>
            </div>
          </form>
        </Panel>
      )}

      <Panel
        title="Listado"
        eyebrow="Búsqueda"
        actions={
          <form className="search-form" onSubmit={(e) => { e.preventDefault(); setAppliedQuery(query.trim()); }}>
            <label className="sr-only" htmlFor="customer-search">Buscar cliente</label>
            <input id="customer-search" className="input" placeholder="CI, nombre, teléfono o email" value={query} onChange={(e) => setQuery(e.target.value)} />
            <button type="submit" className="btn btn--ghost"><Icon name="search" size={16} /> Buscar</button>
          </form>
        }
      >
        <ErrorBanner message={listError} />
        {listLoading ? (
          <Spinner label="Cargando clientes..." />
        ) : customers.length === 0 ? (
          <EmptyState title="Sin clientes" text="No se encontraron clientes para la búsqueda actual." />
        ) : (
          <div className="table-wrap table-wrap--flush">
            <table className="table">
              <thead>
                <tr><th>CI</th><th>Nombre</th><th>Teléfono</th><th>Email</th><th>Estado</th><th></th></tr>
              </thead>
              <tbody>
                {customers.map((c) => (
                  <tr key={c.id}>
                    <td className="mono">{c.ci}</td>
                    <td>{c.first_name} {c.last_name}</td>
                    <td>{c.phone}{c.phone_secondary ? <span className="cell-sub">{c.phone_secondary}</span> : null}</td>
                    <td>{c.email || "—"}</td>
                    <td><StatusBadge status={c.status} /></td>
                    <td className="cell-actions">
                      <button type="button" className="btn btn--small btn--ghost" onClick={() => { setDetail(null); setSelectedOrderId(null); setOrderDetail(null); setOrderError(""); setSelectedId(c.id); reloadDetail(); setEditError(""); }}>Ver ficha</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
    </div>
  );
}
