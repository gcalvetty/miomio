import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { api, errorMessage } from "../api";
import { Badge, EmptyState, ErrorBanner, FormError, FormSuccess, Icon, PageHeader, Panel, Spinner, StatusBadge } from "../components";
import { formatDateTime, formatMoney, fullName, methodLabel, orderChannelLabel, statusLabel } from "../format";
import { useReload } from "../hooks";
import type { Coupon, Customer, ModuleProps, Order, OrderDetail, Product } from "../types";

const ORDER_STATUSES = ["", "pending_payment", "partially_paid", "reserved", "paid", "fulfilled", "cancelled", "expired"];
const ADMIN_ROLES = new Set(["owner", "superadmin", "admin_general"]);

type NewItem = { variant_id: string; quantity: string };

export default function Sales({ can, notify, user }: ModuleProps) {
  const [tab, setTab] = useState<"orders" | "coupons">("orders");

  const [orders, setOrders] = useState<Order[]>([]);
  const [ordersError, setOrdersError] = useState("");
  const [version, reload] = useReload();
  const [statusFilter, setStatusFilter] = useState("");
  const [query, setQuery] = useState("");
  const [appliedQuery, setAppliedQuery] = useState("");
  const ordersKey = `${statusFilter}::${appliedQuery}::${version}`;
  const [loadedOrdersKey, setLoadedOrdersKey] = useState<string | null>(null);
  const ordersLoading = loadedOrdersKey !== ordersKey;

  const [customers, setCustomers] = useState<Customer[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [showCreate, setShowCreate] = useState(false);
  const [customerId, setCustomerId] = useState("");
  const [customerFilter, setCustomerFilter] = useState("");
  const [items, setItems] = useState<NewItem[]>([{ variant_id: "", quantity: "1" }]);
  const [holdType, setHoldType] = useState<"selection" | "reservation">("selection");
  const [channel, setChannel] = useState("in_store");
  const [couponCode, setCouponCode] = useState("");
  const [notes, setNotes] = useState("");
  const [payMethod, setPayMethod] = useState<"cash" | "qr">("cash");
  const [payAmount, setPayAmount] = useState("");
  const [payRef, setPayRef] = useState("");
  const [createSaving, setCreateSaving] = useState(false);
  const [createError, setCreateError] = useState("");
  const [createOk, setCreateOk] = useState("");

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<OrderDetail | null>(null);
  const [detailError, setDetailError] = useState("");
  const [detailVersion, reloadDetail] = useReload();
  const detailKey = selectedId ? `${selectedId}::${detailVersion}` : null;
  const [loadedDetailKey, setLoadedDetailKey] = useState<string | null>(null);
  const detailLoading = detailKey !== null && loadedDetailKey !== detailKey;
  const [actionError, setActionError] = useState("");

  const [payFormMethod, setPayFormMethod] = useState<"cash" | "qr">("cash");
  const [payFormAmount, setPayFormAmount] = useState("");
  const [payFormRef, setPayFormRef] = useState("");
  const [payFormNotes, setPayFormNotes] = useState("");
  const [paySaving, setPaySaving] = useState(false);
  const [payError, setPayError] = useState("");
  const [paymentBusy, setPaymentBusy] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [cancelReason, setCancelReason] = useState("");
  const [showCancel, setShowCancel] = useState(false);
  const [actionBusy, setActionBusy] = useState(false);

  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [couponsError, setCouponsError] = useState("");
  const [couponStatus, setCouponStatus] = useState("");
  const couponsKey = tab === "coupons" ? `${couponStatus}::${version}` : null;
  const [loadedCouponsKey, setLoadedCouponsKey] = useState<string | null>(null);
  const couponsLoading = couponsKey !== null && loadedCouponsKey !== couponsKey;

  const canWrite = can("sales.write");
  const canCreatePayment = can("payments.create");
  const canVerify = can("payments.verify");
  const canCancel = canWrite && !!user && ADMIN_ROLES.has(user.role_code);

  useEffect(() => {
    let cancelled = false;
    api<{ customers: Customer[] }>("/api/customers?q=")
      .then((res) => { if (!cancelled) setCustomers(res.customers); })
      .catch(() => undefined);
    api<{ products: Product[] }>("/api/products?status=active")
      .then((res) => { if (!cancelled) setProducts(res.products); })
      .catch(() => undefined);
    return () => { cancelled = true; };
  }, [version]);

  useEffect(() => {
    let cancelled = false;
    const params = new URLSearchParams();
    if (statusFilter) params.set("status", statusFilter);
    if (appliedQuery.trim()) params.set("q", appliedQuery.trim());
    const qs = params.toString();
    api<{ orders: Order[] }>(`/api/orders${qs ? `?${qs}` : ""}`)
      .then((res) => {
        if (cancelled) return;
        setOrders(res.orders);
        setOrdersError("");
      })
      .catch((err) => { if (!cancelled) setOrdersError(errorMessage(err)); })
      .finally(() => { if (!cancelled) setLoadedOrdersKey(ordersKey); });
    return () => { cancelled = true; };
  }, [statusFilter, appliedQuery, ordersKey]);

  useEffect(() => {
    if (!selectedId || !detailKey) return;
    let cancelled = false;
    api<OrderDetail>(`/api/orders/${selectedId}`)
      .then((res) => {
        if (cancelled) return;
        setDetail(res);
        setDetailError("");
      })
      .catch((err) => { if (!cancelled) setDetailError(errorMessage(err)); })
      .finally(() => { if (!cancelled) setLoadedDetailKey(detailKey); });
    return () => { cancelled = true; };
  }, [selectedId, detailKey]);

  useEffect(() => {
    if (tab !== "coupons") return;
    let cancelled = false;
    const qs = couponStatus ? `?status=${encodeURIComponent(couponStatus)}` : "";
    api<{ coupons: Coupon[] }>(`/api/coupons${qs}`)
      .then((res) => {
        if (cancelled) return;
        setCoupons(res.coupons);
        setCouponsError("");
      })
      .catch((err) => { if (!cancelled) setCouponsError(errorMessage(err)); })
      .finally(() => { if (!cancelled && couponsKey) setLoadedCouponsKey(couponsKey); });
    return () => { cancelled = true; };
  }, [tab, couponStatus, version, couponsKey]);

  const variantOptions = products.flatMap((p) =>
    p.variants
      .filter((v) => v.active && p.status === "active")
      .map((v) => ({
        id: v.id,
        label: `${p.name} — ${[v.size_label, v.color, v.variant_code].filter(Boolean).join(" / ")} · ${formatMoney(p.price_bob)} · stock ${v.stock_qty}`,
        price: p.price_bob,
        stock: v.stock_qty,
      })),
  );

  const filteredCustomers = customers.filter((c) => {
    const f = customerFilter.trim().toLowerCase();
    if (!f) return true;
    return `${c.ci} ${c.first_name} ${c.last_name} ${c.phone}`.toLowerCase().includes(f);
  });

  const itemsSubtotal = items.reduce((sum, it) => {
    const opt = variantOptions.find((o) => o.id === it.variant_id);
    return sum + (opt ? opt.price * (Number(it.quantity) || 0) : 0);
  }, 0);

  function updateItem(index: number, patch: Partial<NewItem>) {
    setItems((prev) => prev.map((it, i) => (i === index ? { ...it, ...patch } : it)));
  }

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    setCreateSaving(true);
    setCreateError("");
    setCreateOk("");
    try {
      const cleanItems = items
        .filter((it) => it.variant_id && Number(it.quantity) > 0)
        .map((it) => ({ variant_id: it.variant_id, quantity: Number(it.quantity) }));
      if (cleanItems.length === 0) {
        setCreateError("Agrega al menos un producto con cantidad válida.");
        setCreateSaving(false);
        return;
      }
      const payload: Record<string, unknown> = {
        customer_id: customerId,
        items: cleanItems,
        hold_type: holdType,
        channel,
      };
      if (couponCode.trim()) payload.coupon_code = couponCode.trim();
      if (notes.trim()) payload.notes = notes.trim();
      if (payAmount !== "" && Number(payAmount) > 0) {
        payload.payment = { method: payMethod, amount_bob: Number(payAmount) };
        if (payMethod === "qr" && payRef.trim()) (payload.payment as Record<string, unknown>).reference_code = payRef.trim();
      }
      const res = await api<{ order: Order }>("/api/orders", { method: "POST", body: payload });
      setCreateOk(`Orden ${res.order.order_number} creada por ${formatMoney(res.order.total_bob)}.`);
      notify(`Orden ${res.order.order_number} creada.`);
      setShowCreate(false);
      setCustomerId("");
      setCustomerFilter("");
      setItems([{ variant_id: "", quantity: "1" }]);
      setHoldType("selection");
      setChannel("in_store");
      setCouponCode("");
      setNotes("");
      setPayAmount("");
      setPayRef("");
      reload();
      setDetail(null);
      reloadDetail();
      setSelectedId(res.order.id);
    } catch (err) {
      setCreateError(errorMessage(err));
    } finally {
      setCreateSaving(false);
    }
  }

  async function handleAddPayment(e: FormEvent) {
    e.preventDefault();
    if (!selectedId || !detail) return;
    setPaySaving(true);
    setPayError("");
    try {
      const payload: Record<string, unknown> = { method: payFormMethod, amount_bob: Number(payFormAmount || 0) };
      if (payFormMethod === "qr" && payFormRef.trim()) payload.reference_code = payFormRef.trim();
      if (payFormNotes.trim()) payload.notes = payFormNotes.trim();
      await api(`/api/orders/${selectedId}/payments`, { method: "POST", body: payload });
      setPayFormAmount("");
      setPayFormRef("");
      setPayFormNotes("");
      notify("Pago registrado, pendiente de verificación.");
      reloadDetail();
      reload();
    } catch (err) {
      setPayError(errorMessage(err));
    } finally {
      setPaySaving(false);
    }
  }

  async function handleVerify(paymentId: string) {
    setPaymentBusy(paymentId);
    setActionError("");
    try {
      const res = await api<{ ok: boolean; order: Order }>(`/api/payments/${paymentId}/verify`, { method: "POST", body: {} });
      notify(`Pago verificado. Orden en estado: ${statusLabel(res.order.status)}.`);
      reloadDetail();
      reload();
    } catch (err) {
      setActionError(errorMessage(err));
    } finally {
      setPaymentBusy(null);
    }
  }

  async function handleReject(paymentId: string) {
    setPaymentBusy(paymentId);
    setActionError("");
    try {
      await api(`/api/payments/${paymentId}/reject`, { method: "POST", body: { reason: rejectReason.trim() || undefined } });
      setRejectingId(null);
      setRejectReason("");
      notify("Pago rechazado.");
      reloadDetail();
      reload();
    } catch (err) {
      setActionError(errorMessage(err));
    } finally {
      setPaymentBusy(null);
    }
  }

  async function handleFulfill() {
    if (!selectedId) return;
    setActionBusy(true);
    setActionError("");
    try {
      await api(`/api/orders/${selectedId}/fulfill`, { method: "POST", body: {} });
      notify("Orden marcada como entregada.");
      reloadDetail();
      reload();
    } catch (err) {
      setActionError(errorMessage(err));
    } finally {
      setActionBusy(false);
    }
  }

  async function handleCancel() {
    if (!selectedId) return;
    setActionBusy(true);
    setActionError("");
    try {
      const res = await api<{ ok: boolean; order: Order; coupon: Coupon | null }>(`/api/orders/${selectedId}/cancel`, {
        method: "POST",
        body: { reason: cancelReason.trim() || undefined },
      });
      setShowCancel(false);
      setCancelReason("");
      notify(res.coupon ? `Orden cancelada. Cupón generado: ${res.coupon.code} por ${formatMoney(res.coupon.remaining_amount_bob)}.` : "Orden cancelada; stock restaurado.");
      reloadDetail();
      reload();
    } catch (err) {
      setActionError(errorMessage(err));
    } finally {
      setActionBusy(false);
    }
  }

  async function handleProcessExpirations() {
    setActionBusy(true);
    setActionError("");
    try {
      const res = await api<{ cancelled: number; expiredReservations: number; expiredTickets: number }>("/api/expirations/process");
      notify(`Expiraciones procesadas: ${res.cancelled} selección(es), ${res.expiredReservations} reserva(s), ${res.expiredTickets} ticket(s).`);
      reloadDetail();
      reload();
    } catch (err) {
      setActionError(errorMessage(err));
    } finally {
      setActionBusy(false);
    }
  }

  // ---------- Detail view ----------
  if (selectedId) {
    const order = detail?.order ?? null;
    const remaining = order ? Number(order.total_bob) - Number(order.amount_paid_verified_bob) - Number(order.amount_pending_bob) : 0;
    const canAddPayment = canCreatePayment && !!order && !["paid", "cancelled", "expired", "fulfilled"].includes(order.status) && remaining > 0;
    return (
      <div className="module">
        <PageHeader
          eyebrow="Ventas"
          title={order ? `Orden ${order.order_number}` : "Orden"}
          lead={order ? `${fullName(order.customer_first_name, order.customer_last_name)} · CI ${order.customer_ci ?? "—"} · ${formatDateTime(order.created_at)}` : undefined}
          actions={
            <>
              <button type="button" className="btn btn--ghost" onClick={() => { setSelectedId(null); setDetail(null); setActionError(""); setShowCancel(false); setPayError(""); }}>
                <Icon name="back" size={16} /> Volver a ventas
              </button>
              {order?.status === "paid" && canWrite && (
                <button type="button" className="btn btn--primary" onClick={handleFulfill} disabled={actionBusy}>{actionBusy ? "Procesando..." : "Marcar entregada"}</button>
              )}
              {order && canCancel && !["cancelled", "expired", "fulfilled"].includes(order.status) && (
                <button type="button" className="btn btn--danger" onClick={() => setShowCancel((v) => !v)}>Cancelar venta</button>
              )}
            </>
          }
        />
        <ErrorBanner message={detailError || actionError} />
        {detailLoading && !detail && <Spinner />}

        {showCancel && order && (
          <Panel title={`Cancelar orden ${order.order_number}`} eyebrow="Confirmación" subtitle="Se restaura el stock. Si hubo pagos verificados, se genera un cupón por el monto abonado.">
            <div className="form">
              <label className="field">
                <span className="field__label">Motivo de cancelación</span>
                <input className="input" value={cancelReason} onChange={(e) => setCancelReason(e.target.value)} placeholder="Ej: cliente desistió, error de registro..." />
              </label>
              <div className="form-actions">
                <button type="button" className="btn btn--danger" onClick={handleCancel} disabled={actionBusy}>{actionBusy ? "Cancelando..." : "Confirmar cancelación"}</button>
                <button type="button" className="btn btn--ghost" onClick={() => setShowCancel(false)}>Volver</button>
              </div>
            </div>
          </Panel>
        )}

        {detail && order && (
          <div className="content-grid">
            <div className="stack">
              <Panel title="Resumen de la orden" eyebrow="Estado">
                <dl className="detail-list">
                  <div className="detail-list__row"><dt>Estado</dt><dd><StatusBadge status={order.status} /></dd></div>
                  <div className="detail-list__row"><dt>Cliente</dt><dd>{fullName(order.customer_first_name, order.customer_last_name)} · CI {order.customer_ci ?? "—"}</dd></div>
                  <div className="detail-list__row"><dt>Teléfono</dt><dd>{order.customer_phone ?? "—"}</dd></div>
                  <div className="detail-list__row"><dt>Canal</dt><dd>{orderChannelLabel(order.channel)}</dd></div>
                  <div className="detail-list__row"><dt>Tipo de retención</dt><dd>{order.hold_type === "reservation" ? "Reserva (24 h, anticipo 60%)" : "Selección (15 min)"}</dd></div>
                  <div className="detail-list__row"><dt>Subtotal</dt><dd>{formatMoney(order.subtotal_bob)}</dd></div>
                  <div className="detail-list__row"><dt>Descuento</dt><dd>{formatMoney(order.discount_bob)}</dd></div>
                  <div className="detail-list__row"><dt>Total</dt><dd><strong>{formatMoney(order.total_bob)}</strong></dd></div>
                  <div className="detail-list__row"><dt>Pagado verificado</dt><dd>{formatMoney(order.amount_paid_verified_bob)}</dd></div>
                  <div className="detail-list__row"><dt>Pendiente recibido</dt><dd>{formatMoney(order.amount_pending_bob)}</dd></div>
                  <div className="detail-list__row"><dt>Saldo por cobrar</dt><dd>{formatMoney(remaining)}</dd></div>
                  {order.expires_at && !["paid", "fulfilled", "cancelled", "expired"].includes(order.status) && (
                    <div className="detail-list__row"><dt>Vence</dt><dd>{formatDateTime(order.expires_at)}</dd></div>
                  )}
                  {order.created_at && <div className="detail-list__row"><dt>Creada</dt><dd>{formatDateTime(order.created_at)}</dd></div>}
                  {order.cancelled_at && <div className="detail-list__row"><dt>Cancelada</dt><dd>{formatDateTime(order.cancelled_at)}</dd></div>}
                  {order.cancellation_reason && <div className="detail-list__row"><dt>Motivo</dt><dd>{order.cancellation_reason}</dd></div>}
                  {detail.coupon && <div className="detail-list__row"><dt>Cupón aplicado</dt><dd className="mono">{detail.coupon.code} (-{formatMoney(detail.coupon.remaining_amount_bob + order.discount_bob)})</dd></div>}
                  {order.notes && <div className="detail-list__row"><dt>Notas</dt><dd>{order.notes}</dd></div>}
                </dl>
              </Panel>

              {detail.reservation && (
                <Panel title="Reserva" eyebrow="Retención" subtitle="Anticipo mínimo del 60% para confirmar; vence a las 24 horas.">
                  <dl className="detail-list">
                    <div className="detail-list__row"><dt>Estado</dt><dd><StatusBadge status={detail.reservation.status} /></dd></div>
                    <div className="detail-list__row"><dt>Anticipo mínimo</dt><dd>{formatMoney(detail.reservation.deposit_min_bob)}</dd></div>
                    <div className="detail-list__row"><dt>Anticipo pagado</dt><dd>{formatMoney(detail.reservation.deposit_paid_bob)}</dd></div>
                    <div className="detail-list__row"><dt>Vencimiento</dt><dd>{formatDateTime(detail.reservation.expires_at)}</dd></div>
                    {detail.reservation.expired_at && <div className="detail-list__row"><dt>Expirada</dt><dd>{formatDateTime(detail.reservation.expired_at)}</dd></div>}
                  </dl>
                </Panel>
              )}

              <Panel title="Productos" eyebrow="Detalle" subtitle={`${detail.items.length} línea(s).`}>
                <div className="table-wrap table-wrap--flush">
                  <table className="table">
                    <thead>
                      <tr><th>Producto</th><th>Variante</th><th>Precio</th><th>Cant.</th><th>Total</th></tr>
                    </thead>
                    <tbody>
                      {detail.items.map((it) => (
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
              </Panel>
            </div>

            <div className="stack">
              <Panel title="Pagos" eyebrow="Cobros" subtitle="Solo efectivo o QR. La verificación manual es obligatoria para acreditar el pago.">
                {detail.payments.length === 0 ? (
                  <EmptyState title="Sin pagos registrados" text="Registra un pago recibido para iniciar la verificación." />
                ) : (
                  <div className="table-wrap table-wrap--flush">
                    <table className="table">
                      <thead>
                        <tr><th>Fecha</th><th>Método</th><th>Monto</th><th>Estado</th><th>Referencia</th><th></th></tr>
                      </thead>
                      <tbody>
                        {detail.payments.map((p) => (
                          <tr key={p.id}>
                            <td>{formatDateTime(p.created_at)}{p.verified_at ? <span className="cell-sub">Verif. {formatDateTime(p.verified_at)}</span> : null}</td>
                            <td>{methodLabel(p.method)}</td>
                            <td>{formatMoney(p.amount_bob)}</td>
                            <td><StatusBadge status={p.status} /></td>
                            <td>{p.reference_code || p.notes || "—"}</td>
                            <td className="cell-actions">
                              {p.status === "received" && canVerify && (
                                <div className="action-row">
                                  <button type="button" className="btn btn--small btn--primary" onClick={() => handleVerify(p.id)} disabled={paymentBusy === p.id}>
                                    {paymentBusy === p.id ? "..." : "Verificar"}
                                  </button>
                                  <button type="button" className="btn btn--small btn--danger" onClick={() => { setRejectingId(rejectingId === p.id ? null : p.id); setRejectReason(""); }}>
                                    Rechazar
                                  </button>
                                </div>
                              )}
                              {rejectingId === p.id && (
                                <div className="inline-confirm">
                                  <input className="input input--small" placeholder="Motivo de rechazo" value={rejectReason} onChange={(e) => setRejectReason(e.target.value)} />
                                  <button type="button" className="btn btn--small btn--danger" onClick={() => handleReject(p.id)} disabled={paymentBusy === p.id}>Confirmar rechazo</button>
                                </div>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
                {!canVerify && <p className="hint">Tu rol puede registrar pagos, pero no verificarlos.</p>}

                {canAddPayment && (
                  <form className="form form--boxed" onSubmit={handleAddPayment}>
                    <p className="form__title">Registrar pago recibido</p>
                    <p className="hint">Saldo por cobrar: <strong>{formatMoney(remaining)}</strong>. El pago queda pendiente hasta su verificación manual.</p>
                    <div className="form-grid">
                      <label className="field">
                        <span className="field__label">Método *</span>
                        <select className="select" value={payFormMethod} onChange={(e) => setPayFormMethod(e.target.value as "cash" | "qr")}>
                          <option value="cash">Efectivo</option>
                          <option value="qr">QR</option>
                        </select>
                      </label>
                      <label className="field">
                        <span className="field__label">Monto (Bs) *</span>
                        <input className="input" type="number" min={1} max={Math.max(1, remaining)} step={1} value={payFormAmount} onChange={(e) => setPayFormAmount(e.target.value)} required placeholder={String(remaining)} />
                      </label>
                      {payFormMethod === "qr" && (
                        <label className="field">
                          <span className="field__label">Referencia QR</span>
                          <input className="input" value={payFormRef} onChange={(e) => setPayFormRef(e.target.value)} />
                        </label>
                      )}
                      <label className="field">
                        <span className="field__label">Notas</span>
                        <input className="input" value={payFormNotes} onChange={(e) => setPayFormNotes(e.target.value)} />
                      </label>
                    </div>
                    <FormError message={payError} />
                    <div className="form-actions">
                      <button type="submit" className="btn btn--primary" disabled={paySaving}>{paySaving ? "Registrando..." : "Registrar pago"}</button>
                      <button type="button" className="btn btn--ghost" onClick={() => setPayFormAmount(String(remaining))}>Usar saldo completo</button>
                    </div>
                  </form>
                )}
              </Panel>
            </div>
          </div>
        )}
      </div>
    );
  }

  // ---------- List view ----------
  return (
    <div className="module">
      <PageHeader
        eyebrow="Ventas"
        title="Órdenes, pagos y reservas"
        lead="Selección con liberación automática a los 15 minutos sin pago. Reserva con anticipo mínimo del 60% y vigencia de 24 horas. Pagos solo en efectivo o QR."
        actions={
          <>
            {canWrite && (
              <button type="button" className="btn btn--ghost" onClick={handleProcessExpirations} disabled={actionBusy}>
                {actionBusy ? "Procesando..." : "Procesar expiraciones"}
              </button>
            )}
            {canWrite && (
              <button type="button" className="btn btn--primary" onClick={() => { setShowCreate((v) => !v); setCreateError(""); setCreateOk(""); }}>
                <Icon name="plus" size={16} /> {showCreate ? "Cerrar formulario" : "Nueva orden"}
              </button>
            )}
          </>
        }
      />

      <ErrorBanner message={actionError} />
      <FormSuccess message={createOk} />

      {showCreate && canWrite && (
        <Panel title="Registrar orden" eyebrow="Nueva venta" className="panel--form">
          <form className="form" onSubmit={handleCreate}>
            <div className="form-grid form-grid--3">
              <label className="field">
                <span className="field__label">Buscar cliente</span>
                <input className="input" value={customerFilter} onChange={(e) => setCustomerFilter(e.target.value)} placeholder="Filtrar por CI, nombre o teléfono" />
              </label>
              <label className="field field--span-2">
                <span className="field__label">Cliente *</span>
                <select className="select" value={customerId} onChange={(e) => setCustomerId(e.target.value)} required>
                  <option value="">Selecciona un cliente</option>
                  {filteredCustomers.map((c) => (
                    <option key={c.id} value={c.id}>{c.ci} — {c.first_name} {c.last_name} · {c.phone}</option>
                  ))}
                </select>
              </label>
            </div>

            <div className="form__subtitle">Productos</div>
            {items.map((it, index) => (
              <div key={index} className="item-row">
                <label className="field item-row__variant">
                  <span className="sr-only">Variante</span>
                  <select className="select" value={it.variant_id} onChange={(e) => updateItem(index, { variant_id: e.target.value })} required>
                    <option value="">Selecciona producto y variante</option>
                    {variantOptions.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
                  </select>
                </label>
                <label className="field item-row__qty">
                  <span className="sr-only">Cantidad</span>
                  <input className="input" type="number" min={1} step={1} value={it.quantity} onChange={(e) => updateItem(index, { quantity: e.target.value })} required />
                </label>
                {items.length > 1 && (
                  <button type="button" className="btn btn--small btn--ghost" onClick={() => setItems((prev) => prev.filter((_, i) => i !== index))}>Quitar</button>
                )}
              </div>
            ))}
            <div className="form-actions">
              <button type="button" className="btn btn--ghost" onClick={() => setItems((prev) => [...prev, { variant_id: "", quantity: "1" }])}>+ Agregar producto</button>
              <span className="hint">Subtotal estimado: <strong>{formatMoney(itemsSubtotal)}</strong> (el cupón se aplica al guardar).</span>
            </div>

            <div className="form-grid form-grid--3">
              <label className="field">
                <span className="field__label">Tipo de retención</span>
                <select className="select" value={holdType} onChange={(e) => setHoldType(e.target.value as "selection" | "reservation")}>
                  <option value="selection">Selección — 15 min sin pago</option>
                  <option value="reservation">Reserva — anticipo 60% / 24 h</option>
                </select>
              </label>
              <label className="field">
                <span className="field__label">Canal</span>
                <select className="select" value={channel} onChange={(e) => setChannel(e.target.value)}>
                  <option value="in_store">Tienda</option>
                  <option value="whatsapp">WhatsApp</option>
                  <option value="portal">Portal</option>
                </select>
              </label>
              <label className="field">
                <span className="field__label">Cupón del cliente (opcional)</span>
                <input className="input mono" value={couponCode} onChange={(e) => setCouponCode(e.target.value)} placeholder="CP-XXXXXXXX" />
              </label>
            </div>
            <p className="hint">
              {holdType === "reservation"
                ? "La reserva se activa cuando los pagos verificados alcanzan al menos el 60% del total; vence en 24 horas y el anticipo se convierte en cupón si expira."
                : "La selección descuenta stock y se libera automáticamente si no se completa el pago dentro de 15 minutos."}
            </p>

            <div className="form__subtitle">Pago inicial (opcional — queda pendiente de verificación)</div>
            <div className="form-grid form-grid--3">
              <label className="field">
                <span className="field__label">Método</span>
                <select className="select" value={payMethod} onChange={(e) => setPayMethod(e.target.value as "cash" | "qr")}>
                  <option value="cash">Efectivo</option>
                  <option value="qr">QR</option>
                </select>
              </label>
              <label className="field">
                <span className="field__label">Monto (Bs)</span>
                <input className="input" type="number" min={0} step={1} value={payAmount} onChange={(e) => setPayAmount(e.target.value)} placeholder="0 = sin pago inicial" />
              </label>
              {payMethod === "qr" && (
                <label className="field">
                  <span className="field__label">Referencia QR</span>
                  <input className="input" value={payRef} onChange={(e) => setPayRef(e.target.value)} />
                </label>
              )}
              <label className="field">
                <span className="field__label">Notas</span>
                <input className="input" value={notes} onChange={(e) => setNotes(e.target.value)} />
              </label>
            </div>

            <FormError message={createError} />
            <div className="form-actions">
              <button type="submit" className="btn btn--primary" disabled={createSaving}>{createSaving ? "Guardando..." : "Crear orden"}</button>
              <button type="button" className="btn btn--ghost" onClick={() => { setShowCreate(false); setCreateError(""); }}>Cancelar</button>
            </div>
          </form>
        </Panel>
      )}

      <div className="tab-bar" role="tablist" aria-label="Secciones de ventas">
        <button type="button" role="tab" aria-selected={tab === "orders"} className={`tab ${tab === "orders" ? "tab--active" : ""}`} onClick={() => setTab("orders")}>Órdenes</button>
        <button type="button" role="tab" aria-selected={tab === "coupons"} className={`tab ${tab === "coupons" ? "tab--active" : ""}`} onClick={() => setTab("coupons")}>Cupones</button>
      </div>

      {tab === "orders" && (
        <Panel
          title="Órdenes"
          eyebrow="Listado"
          subtitle="Órdenes recientes con filtro por estado y búsqueda por número, CI, nombre o teléfono."
          actions={
            <form className="search-form" onSubmit={(e) => { e.preventDefault(); setAppliedQuery(query.trim()); }}>
              <label className="sr-only" htmlFor="order-search">Buscar orden</label>
              <input id="order-search" className="input" placeholder="MIO-000001, CI, nombre..." value={query} onChange={(e) => setQuery(e.target.value)} />
              <label className="sr-only" htmlFor="order-status">Estado</label>
              <select id="order-status" className="select" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
                {ORDER_STATUSES.map((s) => <option key={s} value={s}>{s ? statusLabel(s) : "Todos los estados"}</option>)}
              </select>
              <button type="submit" className="btn btn--ghost"><Icon name="search" size={16} /> Buscar</button>
            </form>
          }
        >
          <ErrorBanner message={ordersError} />
          {ordersLoading ? (
            <Spinner label="Cargando órdenes..." />
          ) : orders.length === 0 ? (
            <EmptyState title="Sin órdenes" text="No hay órdenes que coincidan con el filtro actual." />
          ) : (
            <div className="table-wrap table-wrap--flush">
              <table className="table">
                <thead>
                  <tr><th>Orden</th><th>Cliente</th><th>Retención</th><th>Estado</th><th>Total</th><th>Pagado</th><th>Vence</th><th></th></tr>
                </thead>
                <tbody>
                  {orders.map((o) => (
                    <tr key={o.id}>
                      <td>
                        <span className="mono cell-strong">{o.order_number}</span>
                        <span className="cell-sub">{formatDateTime(o.created_at)}</span>
                      </td>
                      <td>
                        {fullName(o.customer_first_name, o.customer_last_name)}
                        <span className="cell-sub">CI {o.customer_ci ?? "—"}</span>
                      </td>
                      <td>{o.hold_type === "reservation" ? <Badge tone="accent">Reserva</Badge> : <Badge tone="neutral">Selección</Badge>}</td>
                      <td><StatusBadge status={o.status} /></td>
                      <td>{formatMoney(o.total_bob)}</td>
                      <td>{formatMoney(o.amount_paid_verified_bob)}</td>
                      <td>{o.expires_at && !["paid", "fulfilled", "cancelled", "expired"].includes(o.status) ? formatDateTime(o.expires_at) : "—"}</td>
                      <td className="cell-actions">
                        <button type="button" className="btn btn--small btn--ghost" onClick={() => { setDetail(null); reloadDetail(); setSelectedId(o.id); setDetailError(""); setActionError(""); setPayError(""); }}>Ver orden</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Panel>
      )}

      {tab === "coupons" && (
        <Panel
          title="Cupones"
          eyebrow="Saldos a favor"
          subtitle="Cupones generados por cancelaciones o reservas expiradas. Se aplican a una compra de igual o mayor valor que el monto original."
          actions={
            <label className="field field--inline">
              <span className="sr-only">Estado del cupón</span>
              <select className="select" value={couponStatus} onChange={(e) => setCouponStatus(e.target.value)}>
                <option value="">Todos</option>
                <option value="active">Activos</option>
                <option value="used">Usados</option>
                <option value="expired">Expirados</option>
              </select>
            </label>
          }
        >
          <ErrorBanner message={couponsError} />
          {couponsLoading ? (
            <Spinner label="Cargando cupones..." />
          ) : coupons.length === 0 ? (
            <EmptyState title="Sin cupones" />
          ) : (
            <div className="table-wrap table-wrap--flush">
              <table className="table">
                <thead>
                  <tr><th>Código</th><th>Cliente</th><th>Monto original</th><th>Saldo</th><th>Estado</th><th>Creado</th><th>Usado</th><th>Notas</th></tr>
                </thead>
                <tbody>
                  {coupons.map((c) => (
                    <tr key={c.id}>
                      <td className="mono cell-strong">{c.code}</td>
                      <td>{fullName(c.customer_first_name, c.customer_last_name)}<span className="cell-sub">CI {c.customer_ci ?? "—"}</span></td>
                      <td>{formatMoney(c.original_amount_bob)}</td>
                      <td>{formatMoney(c.remaining_amount_bob)}</td>
                      <td><StatusBadge status={c.status} /></td>
                      <td>{formatDateTime(c.created_at)}</td>
                      <td>{formatDateTime(c.used_at)}</td>
                      <td>{c.notes || "—"}</td>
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
