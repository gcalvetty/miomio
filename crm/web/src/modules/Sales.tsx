import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { api, errorMessage } from "../api";
import { Badge, EmptyState, ErrorBanner, FormError, FormSuccess, Icon, PageHeader, Panel, Spinner, StatusBadge } from "../components";
import { formatDateTime, formatMoney, fullName, methodLabel, orderChannelLabel, statusLabel } from "../format";
import { useReload } from "../hooks";
import type { Coupon, Customer, ModuleProps, Order, OrderDelivery, OrderDeliveryEvent, OrderDetail, OrderExchange, Product } from "../types";

const ORDER_STATUSES = ["", "pending_payment", "partially_paid", "reserved", "paid", "fulfilled", "cancelled", "expired"];
const ADMIN_ROLES = new Set(["owner", "superadmin", "admin_general"]);

type NewItem = { variant_id: string; quantity: string };

export default function Sales({ can, notify, user }: ModuleProps) {
  const [tab, setTab] = useState<"orders" | "deliveries" | "exchanges" | "coupons">("orders");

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

  const [exchangeOrderItemId, setExchangeOrderItemId] = useState("");
  const [exchangeReplacementId, setExchangeReplacementId] = useState("");
  const [exchangeQuantity, setExchangeQuantity] = useState("1");
  const [exchangeShipping, setExchangeShipping] = useState("0");
  const [exchangeReason, setExchangeReason] = useState("");
  const [exchangeSaving, setExchangeSaving] = useState(false);
  const [exchangeError, setExchangeError] = useState("");
  const [exchangeBusyId, setExchangeBusyId] = useState<string | null>(null);
  const [exchangePayMethod, setExchangePayMethod] = useState<"cash" | "qr">("cash");
  const [exchangePayRef, setExchangePayRef] = useState("");
  const [exchangePayNotes, setExchangePayNotes] = useState("");
  const [exchangeRejectId, setExchangeRejectId] = useState<string | null>(null);
  const [exchangeRejectReason, setExchangeRejectReason] = useState("");
  const [exchangePaymentRejectId, setExchangePaymentRejectId] = useState<string | null>(null);
  const [exchangePaymentRejectReason, setExchangePaymentRejectReason] = useState("");
  const [exchanges, setExchanges] = useState<OrderExchange[]>([]);
  const [exchangesError, setExchangesError] = useState("");
  const [exchangeStatusFilter, setExchangeStatusFilter] = useState("");
  const exchangesKey = tab === "exchanges" ? `${exchangeStatusFilter}::${version}` : null;
  const [loadedExchangesKey, setLoadedExchangesKey] = useState<string | null>(null);
  const exchangesLoading = exchangesKey !== null && loadedExchangesKey !== exchangesKey;

  const [deliveries, setDeliveries] = useState<OrderDelivery[]>([]);
  const [deliveriesError, setDeliveriesError] = useState("");
  const [deliveryStatusFilter, setDeliveryStatusFilter] = useState("");
  const [deliveryQuery, setDeliveryQuery] = useState("");
  const [appliedDeliveryQuery, setAppliedDeliveryQuery] = useState("");
  const deliveriesKey = tab === "deliveries" ? `${deliveryStatusFilter}::${appliedDeliveryQuery}::${version}` : null;
  const [loadedDeliveriesKey, setLoadedDeliveriesKey] = useState<string | null>(null);
  const deliveriesLoading = deliveriesKey !== null && loadedDeliveriesKey !== deliveriesKey;

  const [selectedDeliveryId, setSelectedDeliveryId] = useState<string | null>(null);
  const [deliveryDetail, setDeliveryDetail] = useState<OrderDelivery | null>(null);
  const [deliveryDetailError, setDeliveryDetailError] = useState("");
  const [deliveryDetailVersion, reloadDeliveryDetail] = useReload();
  const deliveryDetailKey = selectedDeliveryId ? `${selectedDeliveryId}::${deliveryDetailVersion}` : null;
  const [loadedDeliveryDetailKey, setLoadedDeliveryDetailKey] = useState<string | null>(null);
  const deliveryDetailLoading = deliveryDetailKey !== null && loadedDeliveryDetailKey !== deliveryDetailKey;
  const [deliveryActionError, setDeliveryActionError] = useState("");
  const [deliveryActionOpen, setDeliveryActionOpen] = useState<"prepare" | "dispatch" | "confirm" | null>(null);
  const [deliveryActionNotes, setDeliveryActionNotes] = useState("");
  const [deliveryActionBusy, setDeliveryActionBusy] = useState(false);
  const [deliveryEventType, setDeliveryEventType] = useState<"observation" | "incident">("observation");
  const [deliveryEventNotes, setDeliveryEventNotes] = useState("");
  const [deliveryEventSaving, setDeliveryEventSaving] = useState(false);
  const [deliveryEventError, setDeliveryEventError] = useState("");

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
  const canReadDeliveries = can("deliveries.read");
  const canWriteDeliveries = can("deliveries.write");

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
    if (tab !== "exchanges") return;
    let cancelled = false;
    const qs = exchangeStatusFilter ? `?status=${encodeURIComponent(exchangeStatusFilter)}` : "";
    api<{ exchanges: OrderExchange[] }>(`/api/exchanges${qs}`)
      .then((res) => {
        if (cancelled) return;
        setExchanges(res.exchanges);
        setExchangesError("");
      })
      .catch((err) => { if (!cancelled) setExchangesError(errorMessage(err)); })
      .finally(() => { if (!cancelled && exchangesKey) setLoadedExchangesKey(exchangesKey); });
    return () => { cancelled = true; };
  }, [tab, exchangeStatusFilter, version, exchangesKey]);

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

  useEffect(() => {
    if (tab !== "deliveries" || !canReadDeliveries) return;
    let cancelled = false;
    const params = new URLSearchParams();
    if (deliveryStatusFilter) params.set("status", deliveryStatusFilter);
    if (appliedDeliveryQuery.trim()) params.set("q", appliedDeliveryQuery.trim());
    const qs = params.toString();
    api<{ deliveries: OrderDelivery[] }>(`/api/deliveries${qs ? `?${qs}` : ""}`)
      .then((res) => {
        if (cancelled) return;
        setDeliveries(res.deliveries);
        setDeliveriesError("");
      })
      .catch((err) => { if (!cancelled) setDeliveriesError(errorMessage(err)); })
      .finally(() => { if (!cancelled && deliveriesKey) setLoadedDeliveriesKey(deliveriesKey); });
    return () => { cancelled = true; };
  }, [tab, deliveryStatusFilter, appliedDeliveryQuery, version, deliveriesKey, canReadDeliveries]);

  useEffect(() => {
    if (!selectedDeliveryId || !deliveryDetailKey || !canReadDeliveries) return;
    let cancelled = false;
    api<{ delivery: OrderDelivery; events: OrderDeliveryEvent[] }>(`/api/deliveries/${selectedDeliveryId}`)
      .then((res) => {
        if (cancelled) return;
        if (res.delivery) {
          setDeliveryDetail({ ...res.delivery, events: res.delivery.events ?? res.events ?? [] });
        } else {
          setDeliveryDetail(null);
        }
        setDeliveryDetailError("");
      })
      .catch((err) => { if (!cancelled) setDeliveryDetailError(errorMessage(err)); })
      .finally(() => { if (!cancelled) setLoadedDeliveryDetailKey(deliveryDetailKey); });
    return () => { cancelled = true; };
  }, [selectedDeliveryId, deliveryDetailKey, canReadDeliveries]);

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

  function resetDeliveryUi() {
    setDeliveryActionError("");
    setDeliveryActionOpen(null);
    setDeliveryActionNotes("");
    setDeliveryEventType("observation");
    setDeliveryEventNotes("");
    setDeliveryEventError("");
  }

  function openDelivery(deliveryId: string) {
    resetExchangeUi();
    resetDeliveryUi();
    setSelectedId(null);
    setDetail(null);
    setDetailError("");
    setActionError("");
    setShowCancel(false);
    setPayError("");
    setTab("deliveries");
    setSelectedDeliveryId(deliveryId);
    setDeliveryDetail(null);
    setDeliveryDetailError("");
    reloadDeliveryDetail();
  }

  function openOrderFromDelivery(orderId: string) {
    resetExchangeUi();
    resetDeliveryUi();
    setSelectedDeliveryId(null);
    setDeliveryDetail(null);
    setDeliveryDetailError("");
    setTab("orders");
    setDetail(null);
    setDetailError("");
    setActionError("");
    setPayError("");
    setShowCancel(false);
    reloadDetail();
    setSelectedId(orderId);
  }

  async function handleCreateDelivery() {
    if (!selectedId) return;
    setActionBusy(true);
    setActionError("");
    try {
      const res = await api<{ ok: boolean; delivery: OrderDelivery }>(`/api/orders/${selectedId}/deliveries`, {
        method: "POST",
        body: {},
      });
      notify(`Entrega ${res.delivery.delivery_number} registrada.`);
      setDetail(null);
      setSelectedId(null);
      resetDeliveryUi();
      setTab("deliveries");
      setSelectedDeliveryId(res.delivery.id);
      setDeliveryDetail(null);
      setDeliveryDetailError("");
      reloadDeliveryDetail();
      reload();
    } catch (err) {
      setActionError(errorMessage(err));
    } finally {
      setActionBusy(false);
    }
  }

  async function handleDeliveryAction(action: "prepare" | "dispatch" | "confirm") {
    if (!selectedDeliveryId) return;
    setDeliveryActionBusy(true);
    setDeliveryActionError("");
    try {
      const notes = deliveryActionNotes.trim();
      await api(`/api/deliveries/${selectedDeliveryId}/${action}`, {
        method: "POST",
        body: notes ? { notes } : {},
      });
      notify(
        action === "prepare"
          ? "Preparación registrada."
          : action === "dispatch"
            ? "Despacho registrado."
            : "Entrega confirmada; la orden quedó entregada.",
      );
      setDeliveryActionOpen(null);
      setDeliveryActionNotes("");
      reloadDeliveryDetail();
      reload();
    } catch (err) {
      setDeliveryActionError(errorMessage(err));
    } finally {
      setDeliveryActionBusy(false);
    }
  }

  async function handleAddDeliveryEvent(e: FormEvent) {
    e.preventDefault();
    if (!selectedDeliveryId) return;
    setDeliveryEventSaving(true);
    setDeliveryEventError("");
    try {
      await api(`/api/deliveries/${selectedDeliveryId}/events`, {
        method: "POST",
        body: { event_type: deliveryEventType, notes: deliveryEventNotes.trim() },
      });
      notify(deliveryEventType === "incident" ? "Incidencia registrada." : "Observación interna registrada.");
      setDeliveryEventNotes("");
      reloadDeliveryDetail();
      reload();
    } catch (err) {
      setDeliveryEventError(errorMessage(err));
    } finally {
      setDeliveryEventSaving(false);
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

  function resetExchangeUi() {
    setExchangeOrderItemId("");
    setExchangeReplacementId("");
    setExchangeQuantity("1");
    setExchangeShipping("0");
    setExchangeReason("");
    setExchangeError("");
    setExchangePayMethod("cash");
    setExchangePayRef("");
    setExchangePayNotes("");
    setExchangeRejectId(null);
    setExchangeRejectReason("");
    setExchangePaymentRejectId(null);
    setExchangePaymentRejectReason("");
  }

  async function handleCreateExchange(e: FormEvent) {
    e.preventDefault();
    if (!selectedId) return;
    setExchangeSaving(true);
    setExchangeError("");
    try {
      if (!exchangeOrderItemId || !exchangeReplacementId) {
        throw new Error("Selecciona la prenda original y su reemplazo.");
      }
      await api(`/api/orders/${selectedId}/exchanges`, {
        method: "POST",
        body: {
          items: [{
            order_item_id: exchangeOrderItemId,
            replacement_variant_id: exchangeReplacementId,
            quantity: Number(exchangeQuantity || 0),
          }],
          shipping_fee_bob: Number(exchangeShipping || 0),
          reason: exchangeReason.trim() || undefined,
        },
      });
      notify("Cambio registrado. Revisa el pago pendiente o completa el cambio.");
      setExchangeOrderItemId("");
      setExchangeReplacementId("");
      setExchangeQuantity("1");
      setExchangeShipping("0");
      setExchangeReason("");
      reloadDetail();
      reload();
    } catch (err) {
      setExchangeError(errorMessage(err));
    } finally {
      setExchangeSaving(false);
    }
  }

  async function handleCompleteExchange(exchangeId: string) {
    setExchangeBusyId(exchangeId);
    setExchangeError("");
    try {
      await api(`/api/exchanges/${exchangeId}/complete`, { method: "POST", body: {} });
      notify("Cambio completado: stock actualizado por la prenda original y el reemplazo.");
      reloadDetail();
      reload();
    } catch (err) {
      setExchangeError(errorMessage(err));
    } finally {
      setExchangeBusyId(null);
    }
  }

  async function handleExchangePayment(exchangeId: string, totalDue: number) {
    setExchangeBusyId(exchangeId);
    setExchangeError("");
    try {
      const payload: Record<string, unknown> = { method: exchangePayMethod, amount_bob: totalDue };
      if (exchangePayMethod === "qr" && exchangePayRef.trim()) payload.reference_code = exchangePayRef.trim();
      if (exchangePayNotes.trim()) payload.notes = exchangePayNotes.trim();
      await api(`/api/exchanges/${exchangeId}/payments`, { method: "POST", body: payload });
      setExchangePayRef("");
      setExchangePayNotes("");
      notify("Pago del cambio registrado, pendiente de verificaci\u00f3n manual.");
      reloadDetail();
      reload();
    } catch (err) {
      setExchangeError(errorMessage(err));
    } finally {
      setExchangeBusyId(null);
    }
  }

  async function handleVerifyExchangePayment(exchangeId: string) {
    setExchangeBusyId(exchangeId);
    setExchangeError("");
    try {
      await api(`/api/exchanges/${exchangeId}/verify-payment`, { method: "POST", body: {} });
      notify("Pago del cambio verificado y cambio completado; stock actualizado.");
      reloadDetail();
      reload();
    } catch (err) {
      setExchangeError(errorMessage(err));
    } finally {
      setExchangeBusyId(null);
    }
  }

  async function handleRejectExchangePayment(exchangeId: string) {
    setExchangeBusyId(exchangeId);
    setExchangeError("");
    try {
      await api(`/api/exchanges/${exchangeId}/reject-payment`, {
        method: "POST",
        body: { reason: exchangePaymentRejectReason.trim() || undefined },
      });
      setExchangePaymentRejectId(null);
      setExchangePaymentRejectReason("");
      notify("Pago del cambio rechazado. Puede registrarse un nuevo pago.");
      reloadDetail();
      reload();
    } catch (err) {
      setExchangeError(errorMessage(err));
    } finally {
      setExchangeBusyId(null);
    }
  }

  async function handleRejectExchange(exchangeId: string) {
    setExchangeBusyId(exchangeId);
    setExchangeError("");
    try {
      await api(`/api/exchanges/${exchangeId}/reject`, {
        method: "POST",
        body: { reason: exchangeRejectReason.trim() || undefined },
      });
      setExchangeRejectId(null);
      setExchangeRejectReason("");
      notify("Cambio rechazado.");
      reloadDetail();
      reload();
    } catch (err) {
      setExchangeError(errorMessage(err));
    } finally {
      setExchangeBusyId(null);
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
    const delivery = detail?.delivery ?? null;
    const exchanges = detail?.exchanges ?? [];
    const eligibleExchangeItems = detail?.items.filter((it) => it.category_code === "ropa_nueva" || it.category_code === "ropa_seleccionada") ?? [];
    const activeExchange = exchanges.find((ex) => ex.status === "pending" || ex.status === "completed");
    const canCreateExchange = canWrite && !!order && order.status === "fulfilled" && !activeExchange && eligibleExchangeItems.length > 0;
    const exchangeOriginal = eligibleExchangeItems.find((it) => it.id === exchangeOrderItemId) ?? null;
    const exchangeReplacement = variantOptions.find((o) => o.id === exchangeReplacementId) ?? null;
    const exchangeQtyNum = Number(exchangeQuantity) || 0;
    const exchangeDiffEstimate = exchangeOriginal && exchangeReplacement
      ? Math.max(0, (exchangeReplacement.price - exchangeOriginal.unit_price_bob) * exchangeQtyNum)
      : 0;
    const exchangeTotalEstimate = exchangeDiffEstimate + (Number(exchangeShipping) || 0);
    const exchangeVariantOptions = variantOptions.filter((o) =>
      o.id !== exchangeOriginal?.variant_id && (!exchangeOriginal || o.price >= exchangeOriginal.unit_price_bob));
    return (
      <div className="module">
        <PageHeader
          eyebrow="Ventas"
          title={order ? `Orden ${order.order_number}` : "Orden"}
          lead={order ? `${fullName(order.customer_first_name, order.customer_last_name)} · CI ${order.customer_ci ?? "—"} · ${formatDateTime(order.created_at)}` : undefined}
          actions={
            <>
              <button type="button" className="btn btn--ghost" onClick={() => { setSelectedId(null); setDetail(null); setActionError(""); setShowCancel(false); setPayError(""); resetExchangeUi(); }}>
                <Icon name="back" size={16} /> Volver a ventas
              </button>
              {order?.status === "paid" && canWriteDeliveries && detail && !delivery && (
                <button type="button" className="btn btn--primary" onClick={handleCreateDelivery} disabled={actionBusy}>{actionBusy ? "Procesando..." : "Registrar entrega"}</button>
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

              {canReadDeliveries && (delivery || order.status === "paid" || order.status === "fulfilled") && (
                <Panel title="Entrega" eyebrow="Logística" subtitle="Seguimiento interno de preparación, despacho y entrega. El despacho es opcional.">
                  {delivery ? (
                    <>
                      <dl className="detail-list">
                        <div className="detail-list__row"><dt>Entrega</dt><dd className="mono">{delivery.delivery_number}</dd></div>
                        <div className="detail-list__row"><dt>Estado</dt><dd><StatusBadge status={delivery.status} /></dd></div>
                        {delivery.has_incident === 1 && <div className="detail-list__row"><dt>Incidencia</dt><dd><Badge tone="danger">Con incidencia registrada</Badge></dd></div>}
                        <div className="detail-list__row"><dt>Registrada</dt><dd>{formatDateTime(delivery.created_at)}{delivery.created_by_name ? ` · ${delivery.created_by_name}` : ""}</dd></div>
                        {delivery.prepared_at && <div className="detail-list__row"><dt>Preparada</dt><dd>{formatDateTime(delivery.prepared_at)}{delivery.prepared_by_name ? ` · ${delivery.prepared_by_name}` : ""}</dd></div>}
                        {delivery.dispatched_at && <div className="detail-list__row"><dt>Despachada</dt><dd>{formatDateTime(delivery.dispatched_at)}{delivery.dispatched_by_name ? ` · ${delivery.dispatched_by_name}` : ""}</dd></div>}
                        {delivery.delivered_at && <div className="detail-list__row"><dt>Entregada</dt><dd>{formatDateTime(delivery.delivered_at)}{delivery.delivered_by_name ? ` · ${delivery.delivered_by_name}` : ""}</dd></div>}
                        {delivery.observations && <div className="detail-list__row"><dt>Observaciones internas</dt><dd>{delivery.observations}</dd></div>}
                      </dl>
                      <div className="action-row">
                        <button type="button" className="btn btn--small btn--primary" onClick={() => openDelivery(delivery.id)}>Ver seguimiento de entrega</button>
                      </div>
                      {!canWriteDeliveries && <p className="hint">Tu rol puede consultar la entrega, pero no modificarla.</p>}
                    </>
                  ) : (
                    <p className="hint">
                      {order.status === "paid"
                        ? "Esta orden pagada aún no tiene una entrega registrada."
                        : "Esta orden no tiene una entrega registrada en el módulo de entregas."}
                    </p>
                  )}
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

              <Panel title="Cambios de prendas" eyebrow="Postventa" subtitle="Un cambio por compra. Producto de igual o mayor valor; el comprador paga la diferencia y el segundo envío.">
                <ErrorBanner message={exchangeError} />
                {exchanges.length === 0 ? (
                  <p className="hint">Sin cambios registrados para esta compra.</p>
                ) : (
                  exchanges.map((ex) => {
                    const totalDue = Number(ex.total_due_bob);
                    const isPending = ex.status === "pending";
                    const busy = exchangeBusyId === ex.id;
                    return (
                      <div key={ex.id} className="form form--boxed">
                        <div className="panel__header panel__header--row">
                          <div>
                            <span className="mono cell-strong">{ex.exchange_number}</span>
                            <span className="cell-sub">Registrado {formatDateTime(ex.created_at)}{ex.created_by_name ? ` por ${ex.created_by_name}` : ""}</span>
                          </div>
                          <div className="action-row">
                            <Badge tone={ex.status === "completed" ? "success" : ex.status === "rejected" ? "danger" : "warning"}>{statusLabel(ex.status)}</Badge>
                            <Badge tone={ex.payment_status === "verified" || ex.payment_status === "not_required" ? "success" : ex.payment_status === "rejected" ? "danger" : "warning"}>Pago: {statusLabel(ex.payment_status)}</Badge>
                          </div>
                        </div>
                        <div className="table-wrap table-wrap--flush">
                          <table className="table">
                            <thead>
                              <tr><th>Original</th><th>Reemplazo</th><th>Cant.</th><th>Diferencia</th></tr>
                            </thead>
                            <tbody>
                              {(ex.items ?? []).map((it) => (
                                <tr key={it.id}>
                                  <td>{it.original_product_name}<span className="cell-sub">{it.original_variant_label || "—"} · {formatMoney(it.original_unit_price_bob)}</span></td>
                                  <td>{it.replacement_product_name}<span className="cell-sub">{it.replacement_variant_label || "—"} · {formatMoney(it.replacement_unit_price_bob)}</span></td>
                                  <td>{it.quantity}</td>
                                  <td>{formatMoney(it.price_difference_bob)}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                        <dl className="detail-list">
                          <div className="detail-list__row"><dt>Diferencia</dt><dd>{formatMoney(ex.price_difference_bob)}</dd></div>
                          <div className="detail-list__row"><dt>Segundo envío (comprador)</dt><dd>{formatMoney(ex.shipping_fee_bob)}</dd></div>
                          <div className="detail-list__row"><dt>Total a cobrar</dt><dd><strong>{formatMoney(totalDue)}</strong></dd></div>
                          {ex.reason && <div className="detail-list__row"><dt>Motivo</dt><dd>{ex.reason}</dd></div>}
                          {ex.payment_method && <div className="detail-list__row"><dt>Pago</dt><dd>{methodLabel(ex.payment_method)}{ex.payment_reference ? ` · Ref. ${ex.payment_reference}` : ""}</dd></div>}
                          {ex.payment_rejection_reason && <div className="detail-list__row"><dt>Pago rechazado</dt><dd>{ex.payment_rejection_reason}</dd></div>}
                          {ex.completed_at && <div className="detail-list__row"><dt>Completado</dt><dd>{formatDateTime(ex.completed_at)}{ex.completed_by_name ? ` por ${ex.completed_by_name}` : ""}</dd></div>}
                          {ex.rejection_reason && <div className="detail-list__row"><dt>Rechazo</dt><dd>{ex.rejection_reason}</dd></div>}
                        </dl>

                        {isPending && totalDue > 0 && (ex.payment_status === "pending" || ex.payment_status === "rejected") && canCreatePayment && (
                          <div className="form">
                            <p className="form__title">Registrar pago del cambio (pendiente de verificación)</p>
                            <div className="form-grid">
                              <label className="field">
                                <span className="field__label">Método *</span>
                                <select className="select" value={exchangePayMethod} onChange={(e) => setExchangePayMethod(e.target.value as "cash" | "qr")}>
                                  <option value="cash">Efectivo</option>
                                  <option value="qr">QR</option>
                                </select>
                              </label>
                              <label className="field">
                                <span className="field__label">Monto (Bs)</span>
                                <input className="input" value={formatMoney(totalDue)} disabled readOnly />
                              </label>
                              {exchangePayMethod === "qr" && (
                                <label className="field">
                                  <span className="field__label">Referencia QR</span>
                                  <input className="input" value={exchangePayRef} onChange={(e) => setExchangePayRef(e.target.value)} />
                                </label>
                              )}
                              <label className="field">
                                <span className="field__label">Notas</span>
                                <input className="input" value={exchangePayNotes} onChange={(e) => setExchangePayNotes(e.target.value)} />
                              </label>
                            </div>
                            <div className="form-actions">
                              <button type="button" className="btn btn--primary" onClick={() => handleExchangePayment(ex.id, totalDue)} disabled={busy}>
                                {busy ? "Registrando..." : "Registrar pago"}
                              </button>
                            </div>
                          </div>
                        )}

                        {isPending && totalDue > 0 && ex.payment_status === "received" && (
                          <div className="form">
                            <p className="hint">Pago recibido por {methodLabel(ex.payment_method)} de {formatMoney(totalDue)}. Requiere verificación manual para completar el cambio y mover stock.</p>
                            {canVerify && (
                              <>
                                <div className="action-row">
                                  <button type="button" className="btn btn--primary" onClick={() => handleVerifyExchangePayment(ex.id)} disabled={busy}>
                                    {busy ? "Procesando..." : "Verificar pago y completar"}
                                  </button>
                                  <button type="button" className="btn btn--danger" onClick={() => { setExchangePaymentRejectId(exchangePaymentRejectId === ex.id ? null : ex.id); setExchangePaymentRejectReason(""); }}>
                                    Rechazar pago
                                  </button>
                                </div>
                                {exchangePaymentRejectId === ex.id && (
                                  <div className="inline-confirm">
                                    <input className="input input--small" placeholder="Motivo de rechazo" value={exchangePaymentRejectReason} onChange={(e) => setExchangePaymentRejectReason(e.target.value)} />
                                    <button type="button" className="btn btn--small btn--danger" onClick={() => handleRejectExchangePayment(ex.id)} disabled={busy}>Confirmar rechazo de pago</button>
                                  </div>
                                )}
                              </>
                            )}
                          </div>
                        )}

                        {isPending && totalDue === 0 && canWrite && (
                          <div className="form-actions">
                            <button type="button" className="btn btn--primary" onClick={() => handleCompleteExchange(ex.id)} disabled={busy}>
                              {busy ? "Procesando..." : "Completar cambio"}
                            </button>
                          </div>
                        )}
                        {isPending && totalDue > 0 && ex.payment_status === "pending" && !canCreatePayment && <p className="hint">Tu rol no puede registrar pagos del cambio.</p>}
                        {isPending && canWrite && (
                          <div className="action-row">
                            <button type="button" className="btn btn--small btn--ghost" onClick={() => { setExchangeRejectId(exchangeRejectId === ex.id ? null : ex.id); setExchangeRejectReason(""); }}>Rechazar cambio</button>
                          </div>
                        )}
                        {isPending && exchangeRejectId === ex.id && (
                          <div className="inline-confirm">
                            <input className="input input--small" placeholder="Motivo del rechazo del cambio" value={exchangeRejectReason} onChange={(e) => setExchangeRejectReason(e.target.value)} />
                            <button type="button" className="btn btn--small btn--danger" onClick={() => handleRejectExchange(ex.id)} disabled={busy}>Confirmar rechazo</button>
                          </div>
                        )}
                      </div>
                    );
                  })
                )}

                {order.status !== "fulfilled" && (
                  <p className="hint">El cambio de prendas se habilita cuando la orden está marcada como entregada.</p>
                )}
                {order.status === "fulfilled" && !!activeExchange && (
                  <p className="hint">Esta compra ya tiene un cambio registrado o en curso. Regla comercial: un cambio por compra.</p>
                )}
                {order.status === "fulfilled" && !activeExchange && eligibleExchangeItems.length === 0 && (
                  <p className="hint">La orden no tiene prendas de ropa elegibles para cambio.</p>
                )}

                {canCreateExchange && (
                  <form className="form form--boxed" onSubmit={handleCreateExchange}>
                    <p className="form__title">Registrar cambio de prenda</p>
                    <div className="form-grid">
                      <label className="field">
                        <span className="field__label">Prenda original *</span>
                        <select className="select" value={exchangeOrderItemId} onChange={(e) => { setExchangeOrderItemId(e.target.value); setExchangeReplacementId(""); }} required>
                          <option value="">Selecciona una prenda de la orden</option>
                          {eligibleExchangeItems.map((it) => (
                            <option key={it.id} value={it.id}>{it.product_name_snapshot} · {it.variant_label_snapshot || "—"} · {formatMoney(it.unit_price_bob)} · cant. {it.quantity}</option>
                          ))}
                        </select>
                      </label>
                      <label className="field">
                        <span className="field__label">Prenda de reemplazo (igual o mayor valor) *</span>
                        <select className="select" value={exchangeReplacementId} onChange={(e) => setExchangeReplacementId(e.target.value)} required disabled={!exchangeOriginal}>
                          <option value="">Selecciona producto y variante</option>
                          {exchangeVariantOptions.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
                        </select>
                      </label>
                      <label className="field">
                        <span className="field__label">Cantidad *</span>
                        <input className="input" type="number" min={1} max={exchangeOriginal?.quantity ?? 1} step={1} value={exchangeQuantity} onChange={(e) => setExchangeQuantity(e.target.value)} required />
                      </label>
                      <label className="field">
                        <span className="field__label">Segundo envío a cargo del comprador (Bs) *</span>
                        <input className="input" type="number" min={0} step={1} value={exchangeShipping} onChange={(e) => setExchangeShipping(e.target.value)} required />
                      </label>
                      <label className="field field--span-2">
                        <span className="field__label">Motivo del cambio</span>
                        <input className="input" value={exchangeReason} onChange={(e) => setExchangeReason(e.target.value)} placeholder="Ej: talla incorrecta, cambio de color..." />
                      </label>
                    </div>
                    <p className="hint">
                      Diferencia estimada: <strong>{formatMoney(exchangeDiffEstimate)}</strong> · Total a cobrar (diferencia + segundo envío): <strong>{formatMoney(exchangeTotalEstimate)}</strong>. El stock se mueve al completar el cambio.
                    </p>
                    <div className="form-actions">
                      <button type="submit" className="btn btn--primary" disabled={exchangeSaving}>{exchangeSaving ? "Registrando..." : "Registrar cambio"}</button>
                    </div>
                  </form>
                )}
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

  // ---------- Delivery detail view ----------
  if (selectedDeliveryId) {
    const delivery = deliveryDetail;
    const events = delivery?.events ?? [];
    const isDelivered = delivery?.status === "delivered";
    return (
      <div className="module">
        <PageHeader
          eyebrow="Entregas"
          title={delivery ? `Entrega ${delivery.delivery_number}` : "Entrega"}
          lead={delivery ? `${delivery.order_number ?? "—"} · ${fullName(delivery.customer_first_name, delivery.customer_last_name)} · CI ${delivery.customer_ci ?? "—"}` : undefined}
          actions={
            <>
              <button type="button" className="btn btn--ghost" onClick={() => { resetDeliveryUi(); setSelectedDeliveryId(null); setDeliveryDetail(null); setDeliveryDetailError(""); reload(); }}>
                <Icon name="back" size={16} /> Volver a entregas
              </button>
              {delivery && (
                <button type="button" className="btn btn--ghost" onClick={() => openOrderFromDelivery(delivery.order_id)}>Ver orden</button>
              )}
            </>
          }
        />
        <ErrorBanner message={deliveryDetailError || deliveryActionError} />
        {deliveryDetailLoading && !delivery && <Spinner label="Cargando entrega..." />}

        {delivery && (
          <div className="content-grid">
            <div className="stack">
              <Panel title="Seguimiento" eyebrow="Estado" subtitle="Una entrega por orden. La confirmación marca la orden como entregada sin mover inventario ni reconocer ventas automáticamente.">
                <dl className="detail-list">
                  <div className="detail-list__row"><dt>Entrega</dt><dd className="mono">{delivery.delivery_number}</dd></div>
                  <div className="detail-list__row"><dt>Orden</dt><dd className="mono">{delivery.order_number ?? "—"}</dd></div>
                  <div className="detail-list__row"><dt>Estado de entrega</dt><dd><StatusBadge status={delivery.status} /></dd></div>
                  <div className="detail-list__row"><dt>Estado de la orden</dt><dd><StatusBadge status={delivery.order_status} /></dd></div>
                  {delivery.has_incident === 1 && <div className="detail-list__row"><dt>Incidencia</dt><dd><Badge tone="danger">Con incidencia registrada</Badge></dd></div>}
                  <div className="detail-list__row"><dt>Registrada</dt><dd>{formatDateTime(delivery.created_at)}{delivery.created_by_name ? ` · ${delivery.created_by_name}` : ""}</dd></div>
                  {delivery.prepared_at && <div className="detail-list__row"><dt>Preparada</dt><dd>{formatDateTime(delivery.prepared_at)}{delivery.prepared_by_name ? ` · ${delivery.prepared_by_name}` : ""}</dd></div>}
                  {delivery.dispatched_at && <div className="detail-list__row"><dt>Despachada</dt><dd>{formatDateTime(delivery.dispatched_at)}{delivery.dispatched_by_name ? ` · ${delivery.dispatched_by_name}` : ""}</dd></div>}
                  {delivery.delivered_at && <div className="detail-list__row"><dt>Entregada</dt><dd>{formatDateTime(delivery.delivered_at)}{delivery.delivered_by_name ? ` · ${delivery.delivered_by_name}` : ""}</dd></div>}
                  {delivery.observations && <div className="detail-list__row"><dt>Observaciones internas</dt><dd>{delivery.observations}</dd></div>}
                </dl>
              </Panel>

              <Panel title="Historial de eventos" eyebrow="Trazabilidad" subtitle="Bitácora inmutable de la entrega: hitos de estado, observaciones e incidencias.">
                {events.length === 0 ? (
                  <EmptyState title="Sin eventos" text="La entrega todavía no tiene eventos registrados." />
                ) : (
                  <ul className="plain-list">
                    {events.map((ev) => (
                      <li key={ev.id}>
                        <span className="delivery-event__meta">
                          <StatusBadge status={ev.event_type} />
                          <span>{formatDateTime(ev.created_at)}{ev.actor_name ? ` · ${ev.actor_name}` : ""}</span>
                        </span>
                        {(ev.status_before || ev.status_after) && (
                          <span className="cell-sub">
                            Estado: {ev.status_before ? statusLabel(ev.status_before) : "—"} → {ev.status_after ? statusLabel(ev.status_after) : "—"}
                          </span>
                        )}
                        {ev.notes && <span className="delivery-event__notes">{ev.notes}</span>}
                      </li>
                    ))}
                  </ul>
                )}
              </Panel>

              {canWriteDeliveries && (
                <Panel title="Observaciones internas" eyebrow="Bitácora" subtitle="Solo visibles para el personal con permiso de entregas. No se exponen al cliente.">
                  <ErrorBanner message={deliveryEventError} />
                  <form className="form" onSubmit={handleAddDeliveryEvent}>
                    <div className="form-grid">
                      <label className="field">
                        <span className="field__label">Tipo *</span>
                        <select className="select" value={deliveryEventType} onChange={(e) => setDeliveryEventType(e.target.value as "observation" | "incident")}>
                          <option value="observation">Observación</option>
                          <option value="incident">Incidencia</option>
                        </select>
                      </label>
                      <label className="field field--span-2">
                        <span className="field__label">Nota interna *</span>
                        <input className="input" value={deliveryEventNotes} onChange={(e) => setDeliveryEventNotes(e.target.value)} maxLength={1000} required placeholder="Detalle operativo de la entrega..." />
                      </label>
                    </div>
                    <div className="form-actions">
                      <button type="submit" className="btn btn--primary" disabled={deliveryEventSaving}>{deliveryEventSaving ? "Registrando..." : "Agregar a la bitácora"}</button>
                    </div>
                  </form>
                </Panel>
              )}
            </div>

            <div className="stack">
              <Panel title="Acciones" eyebrow="Operación" subtitle="Preparar, despachar (opcional) y confirmar la entrega.">
                {!canWriteDeliveries ? (
                  <p className="hint">Tu rol puede consultar la entrega, pero no modificarla.</p>
                ) : isDelivered ? (
                  <p className="hint">Entrega confirmada. La orden quedó marcada como entregada.</p>
                ) : (
                  <div className="form">
                    {delivery.status === "pending" && <p className="hint">Registra la preparación para avanzar en el seguimiento.</p>}
                    {delivery.status === "preparing" && <p className="hint">Puedes registrar el despacho (opcional) o confirmar la entrega directamente.</p>}
                    {delivery.status === "dispatched" && <p className="hint">Despacho registrado. Confirma la entrega para cerrar el flujo.</p>}
                    <div className="action-row">
                      {delivery.status === "pending" && (
                        <button type="button" className="btn btn--primary" onClick={() => { setDeliveryActionOpen(deliveryActionOpen === "prepare" ? null : "prepare"); setDeliveryActionNotes(""); setDeliveryActionError(""); }}>Registrar preparación</button>
                      )}
                      {delivery.status === "preparing" && (
                        <button type="button" className="btn btn--primary" onClick={() => { setDeliveryActionOpen(deliveryActionOpen === "dispatch" ? null : "dispatch"); setDeliveryActionNotes(""); setDeliveryActionError(""); }}>Registrar despacho</button>
                      )}
                      {(delivery.status === "preparing" || delivery.status === "dispatched") && (
                        <button type="button" className="btn btn--primary" onClick={() => { setDeliveryActionOpen(deliveryActionOpen === "confirm" ? null : "confirm"); setDeliveryActionNotes(""); setDeliveryActionError(""); }}>Confirmar entrega</button>
                      )}
                    </div>
                    {deliveryActionOpen && (
                      <div className="form form--boxed">
                        <p className="form__title">
                          {deliveryActionOpen === "prepare" ? "Registrar preparación" : deliveryActionOpen === "dispatch" ? "Registrar despacho" : "Confirmar entrega"}
                        </p>
                        {deliveryActionOpen === "confirm" && (
                          <p className="hint">La orden pasará de Pagada a Entregada. No se realizan movimientos de inventario ni se reconocen ventas automáticamente.</p>
                        )}
                        <label className="field">
                          <span className="field__label">Nota interna (opcional)</span>
                          <input className="input" value={deliveryActionNotes} onChange={(e) => setDeliveryActionNotes(e.target.value)} maxLength={500} placeholder="Responsable, detalle operativo..." />
                        </label>
                        <div className="form-actions">
                          <button type="button" className="btn btn--primary" onClick={() => handleDeliveryAction(deliveryActionOpen)} disabled={deliveryActionBusy}>{deliveryActionBusy ? "Procesando..." : "Confirmar acción"}</button>
                          <button type="button" className="btn btn--ghost" onClick={() => { setDeliveryActionOpen(null); setDeliveryActionNotes(""); }} disabled={deliveryActionBusy}>Cancelar</button>
                        </div>
                      </div>
                    )}
                  </div>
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
        {canReadDeliveries && (
          <button type="button" role="tab" aria-selected={tab === "deliveries"} className={`tab ${tab === "deliveries" ? "tab--active" : ""}`} onClick={() => setTab("deliveries")}>Entregas</button>
        )}
        <button type="button" role="tab" aria-selected={tab === "exchanges"} className={`tab ${tab === "exchanges" ? "tab--active" : ""}`} onClick={() => setTab("exchanges")}>Cambios</button>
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
                        <button type="button" className="btn btn--small btn--ghost" onClick={() => { resetExchangeUi(); setDetail(null); reloadDetail(); setSelectedId(o.id); setDetailError(""); setActionError(""); setPayError(""); }}>Ver orden</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Panel>
      )}

      {tab === "deliveries" && canReadDeliveries && (
        <Panel
          title="Entregas"
          eyebrow="Logística"
          subtitle="Una entrega por orden. El despacho es opcional; la confirmación marca la orden como entregada sin mover inventario ni reconocer ventas."
          actions={
            <form className="search-form" onSubmit={(e) => { e.preventDefault(); setAppliedDeliveryQuery(deliveryQuery.trim()); }}>
              <label className="sr-only" htmlFor="delivery-search">Buscar entrega</label>
              <input id="delivery-search" className="input" placeholder="ENT-000001, orden, CI, nombre..." value={deliveryQuery} onChange={(e) => setDeliveryQuery(e.target.value)} />
              <label className="sr-only" htmlFor="delivery-status">Estado de entrega</label>
              <select id="delivery-status" className="select" value={deliveryStatusFilter} onChange={(e) => setDeliveryStatusFilter(e.target.value)}>
                <option value="">Todos los estados</option>
                <option value="pending">Pendientes</option>
                <option value="preparing">En preparación</option>
                <option value="dispatched">Despachadas</option>
                <option value="delivered">Entregadas</option>
              </select>
              <button type="submit" className="btn btn--ghost"><Icon name="search" size={16} /> Buscar</button>
            </form>
          }
        >
          <ErrorBanner message={deliveriesError} />
          {deliveriesLoading ? (
            <Spinner label="Cargando entregas..." />
          ) : deliveries.length === 0 ? (
            <EmptyState title="Sin entregas" text="Registra una entrega desde el detalle de una orden pagada." />
          ) : (
            <div className="table-wrap table-wrap--flush">
              <table className="table">
                <thead>
                  <tr><th>Entrega</th><th>Orden</th><th>Cliente</th><th>Estado</th><th>Eventos</th><th>Actualizada</th><th></th></tr>
                </thead>
                <tbody>
                  {deliveries.map((d) => (
                    <tr key={d.id}>
                      <td>
                        <span className="mono cell-strong">{d.delivery_number}</span>
                        <span className="cell-sub">Registrada {formatDateTime(d.created_at)}</span>
                      </td>
                      <td>
                        <span className="mono">{d.order_number ?? "—"}</span>
                        <span className="cell-sub">{statusLabel(d.order_status)}</span>
                      </td>
                      <td>
                        {fullName(d.customer_first_name, d.customer_last_name)}
                        <span className="cell-sub">CI {d.customer_ci ?? "—"}</span>
                      </td>
                      <td>
                        <StatusBadge status={d.status} />
                        {d.has_incident === 1 && <span className="cell-sub"><Badge tone="danger">Incidencia</Badge></span>}
                      </td>
                      <td>{Number(d.event_count ?? d.events?.length ?? 0)}</td>
                      <td>{formatDateTime(d.updated_at)}</td>
                      <td className="cell-actions">
                        <button type="button" className="btn btn--small btn--ghost" onClick={() => openDelivery(d.id)}>Ver entrega</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Panel>
      )}

      {tab === "exchanges" && (
        <Panel
          title="Cambios de prendas"
          eyebrow="Postventa"
          subtitle="Un cambio por compra: producto igual o mayor con diferencia y segundo envío a cargo del comprador. El stock se mueve al completar el cambio."
          actions={
            <label className="field field--inline">
              <span className="sr-only">Estado del cambio</span>
              <select className="select" value={exchangeStatusFilter} onChange={(e) => setExchangeStatusFilter(e.target.value)}>
                <option value="">Todos</option>
                <option value="pending">Pendientes</option>
                <option value="completed">Completados</option>
                <option value="rejected">Rechazados</option>
              </select>
            </label>
          }
        >
          <ErrorBanner message={exchangesError} />
          {exchangesLoading ? (
            <Spinner label="Cargando cambios..." />
          ) : exchanges.length === 0 ? (
            <EmptyState title="Sin cambios" text="Registra un cambio desde el detalle de una orden entregada." />
          ) : (
            <div className="table-wrap table-wrap--flush">
              <table className="table">
                <thead>
                  <tr><th>Cambio</th><th>Orden</th><th>Cliente</th><th>Estado</th><th>Pago</th><th>Diferencia</th><th>Envío</th><th>Total</th><th>Creado</th><th></th></tr>
                </thead>
                <tbody>
                  {exchanges.map((ex) => (
                    <tr key={ex.id}>
                      <td className="mono cell-strong">{ex.exchange_number}</td>
                      <td className="mono">{ex.order_number ?? "—"}</td>
                      <td>{fullName(ex.customer_first_name, ex.customer_last_name)}<span className="cell-sub">CI {ex.customer_ci ?? "—"}</span></td>
                      <td><StatusBadge status={ex.status} /></td>
                      <td><StatusBadge status={ex.payment_status} /></td>
                      <td>{formatMoney(ex.price_difference_bob)}</td>
                      <td>{formatMoney(ex.shipping_fee_bob)}</td>
                      <td><strong>{formatMoney(ex.total_due_bob)}</strong></td>
                      <td>{formatDateTime(ex.created_at)}</td>
                      <td className="cell-actions">
                        <button type="button" className="btn btn--small btn--ghost" onClick={() => { resetExchangeUi(); setTab("orders"); setDetail(null); reloadDetail(); setSelectedId(ex.order_id); setDetailError(""); setActionError(""); setPayError(""); }}>Ver orden</button>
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
