// Formatting helpers (es-BO locale, Bob amounts as integers).

export function formatMoney(value: number | null | undefined): string {
  const n = Number(value ?? 0);
  return `Bs ${n.toLocaleString("es-BO")}`;
}

export function formatDateTime(value?: string | null): string {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString("es-BO", { dateStyle: "short", timeStyle: "short" });
}

export function formatDate(value?: string | null): string {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("es-BO", { dateStyle: "medium" });
}

export function toDateInputValue(value?: string | null): string {
  if (!value) return "";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  return d.toISOString().slice(0, 10);
}

export function todayInputValue(): string {
  return new Date().toISOString().slice(0, 10);
}

export function monthStartInputValue(): string {
  const d = new Date();
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-01`;
}

const STATUS_LABELS: Record<string, string> = {
  // orders
  draft: "Borrador",
  pending_payment: "Pago pendiente",
  partially_paid: "Pago parcial",
  reserved: "Reservada",
  paid: "Pagada",
  fulfilled: "Entregada",
  cancelled: "Cancelada",
  expired: "Expirada",
  // exchanges
  completed: "Completado",
  not_required: "No requerido",
  // deliveries
  preparing: "En preparaci\u00f3n",
  dispatched: "Despachada",
  delivered: "Entregada",
  registered: "Registrada",
  observation: "Observaci\u00f3n",
  incident: "Incidencia",
  // payments
  received: "Recibido",
  verified: "Verificado",
  rejected: "Rechazado",
  refunded: "Reembolsado",
  // reservations
  active: "Activo",
  // coupons
  used: "Usado",
  void: "Anulado",
  // club tickets
  redeemed: "Canjeado",
  // cash
  open: "Abierta",
  closed: "Cerrada",
  // customers/users
  inactive: "Inactivo",
  blocked: "Bloqueado",
  pending: "Pendiente",
  // notifications
  new: "Nueva",
  read: "Leída",
  archived: "Archivada",
  // products
  archived_product: "Archivado",
  // payment methods
  cash: "Efectivo",
  qr: "QR",
};

export function statusLabel(status?: string | null): string {
  if (!status) return "—";
  return STATUS_LABELS[status] ?? status;
}

export type Tone = "neutral" | "success" | "warning" | "danger" | "info" | "accent";

export function statusTone(status?: string | null): Tone {
  switch (status) {
    case "paid":
    case "fulfilled":
    case "completed":
    case "verified":
    case "delivered":
    case "active":
    case "open":
    case "success":
      return "success";
    case "pending_payment":
    case "partially_paid":
    case "reserved":
    case "received":
    case "new":
    case "preparing":
    case "pending":
    case "warning":
      return "warning";
    case "cancelled":
    case "expired":
    case "rejected":
    case "incident":
    case "blocked":
    case "error":
    case "danger":
      return "danger";
    case "dispatched":
      return "accent";
    case "used":
    case "redeemed":
    case "read":
    case "observation":
    case "registered":
    case "info":
      return "info";
    default:
      return "neutral";
  }
}

export function methodLabel(method?: string | null): string {
  if (method === "cash") return "Efectivo";
  if (method === "qr") return "QR";
  return method ?? "—";
}

export function movementLabel(type?: string | null): string {
  switch (type) {
    case "IN":
      return "Entrada";
    case "OUT":
      return "Salida";
    case "ADJUSTMENT":
      return "Ajuste";
    case "SALE":
      return "Venta";
    case "SALE_CANCEL":
      return "Cancelación de venta";
    case "RESERVE_HOLD":
      return "Reserva";
    case "RESERVE_RELEASE":
      return "Liberación de reserva";
    case "RETURN_IN":
      return "Devolución";
    case "EXCHANGE_IN":
      return "Cambio (entrada)";
    case "EXCHANGE_OUT":
      return "Cambio (salida)";
    default:
      return type ?? "—";
  }
}

export function orderChannelLabel(channel?: string | null): string {
  if (channel === "in_store") return "Tienda";
  if (channel === "whatsapp") return "WhatsApp";
  if (channel === "portal") return "Portal";
  return channel ?? "—";
}

export function fullName(first?: string | null, last?: string | null): string {
  return [first, last].filter(Boolean).join(" ") || "—";
}
