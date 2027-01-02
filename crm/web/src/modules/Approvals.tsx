import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { api, errorMessage } from "../api";
import { Badge, EmptyState, ErrorBanner, FormSuccess, PageHeader, Panel, Spinner } from "../components";
import { formatDateTime } from "../format";
import { useReload } from "../hooks";
import type { ApprovalRequest, ModuleProps } from "../types";

const OPERATION_LABELS: Record<string, string> = {
  "product.create": "Alta de producto",
  "product.update": "Cambio sensible de producto",
  "variant.create": "Alta de variante",
  "variant.update": "Cambio sensible de variante",
};

const STATUS_META: Record<string, { label: string; tone: "neutral" | "success" | "warning" | "danger" | "info" }> = {
  pending: { label: "Pendiente", tone: "warning" },
  approved: { label: "Aprobada", tone: "info" },
  rejected: { label: "Rechazada", tone: "danger" },
  cancelled: { label: "Cancelada", tone: "neutral" },
  executed: { label: "Ejecutada", tone: "success" },
};

const FIELD_LABELS: Record<string, string> = {
  category_id: "Categoría (ID)",
  category_code: "Categoría",
  name: "Nombre",
  sku: "SKU",
  description: "Descripción",
  price_bob: "Precio (Bs)",
  cost_bob: "Costo (Bs)",
  status: "Estado",
  variants: "Variantes",
  product_id: "Producto",
  size_label: "Talla",
  color: "Color",
  variant_code: "Código de variante",
  min_stock: "Stock mínimo",
  active: "Activa",
  stock_qty: "Stock",
};

function operationLabel(type: string): string {
  return OPERATION_LABELS[type] ?? type;
}

function formatValue(key: string, value: unknown): string {
  if (value === null || value === undefined || value === "") return "—";
  if (key === "active") return value === 1 || value === true || value === "1" ? "Sí" : "No";
  if (typeof value === "object") return JSON.stringify(value, null, 2);
  return String(value);
}

function ValueList({ title, values }: { title: string; values: Record<string, unknown> | null }) {
  if (!values) {
    return (
      <div>
        <p className="form__title">{title}</p>
        <p className="field__hint">Sin valores previos (alta de un objeto nuevo).</p>
      </div>
    );
  }
  const entries = Object.entries(values);
  if (entries.length === 0) {
    return (
      <div>
        <p className="form__title">{title}</p>
        <p className="field__hint">Sin datos.</p>
      </div>
    );
  }
  return (
    <div>
      <p className="form__title">{title}</p>
      <dl className="detail-list">
        {entries.map(([key, value]) => (
          <div key={key} className="detail-list__row">
            <dt>{FIELD_LABELS[key] ?? key}</dt>
            <dd>
              {typeof value === "object" && value !== null ? (
                <pre className="mono small-text" style={{ margin: 0, whiteSpace: "pre-wrap" }}>{formatValue(key, value)}</pre>
              ) : (
                formatValue(key, value)
              )}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

export default function Approvals({ can, notify, user }: ModuleProps) {
  const canWrite = can("products.write");
  const isOwner = user?.role_code === "owner";
  const ownerCanDecide = isOwner && Boolean(user?.mfa_enabled);

  const [statusFilter, setStatusFilter] = useState("");
  const [version, reload] = useReload();
  const [requests, setRequests] = useState<ApprovalRequest[]>([]);
  const [listError, setListError] = useState("");
  const listKey = `${statusFilter}::${version}`;
  const [loadedListKey, setLoadedListKey] = useState<string | null>(null);
  const listLoading = loadedListKey !== listKey;

  const [selected, setSelected] = useState<ApprovalRequest | null>(null);
  const [detailError, setDetailError] = useState("");
  const [detailLoading, setDetailLoading] = useState(false);

  const [decisionReason, setDecisionReason] = useState("");
  const [cancelReason, setCancelReason] = useState("");
  const [actionError, setActionError] = useState("");
  const [actionOk, setActionOk] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const params = new URLSearchParams();
    if (statusFilter) params.set("status", statusFilter);
    const qs = params.toString();
    api<{ requests: ApprovalRequest[] }>(`/api/approvals/requests${qs ? `?${qs}` : ""}`)
      .then((res) => {
        if (cancelled) return;
        setRequests(res.requests);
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
  }, [statusFilter, version, listKey]);

  async function openRequest(id: string) {
    setDetailLoading(true);
    setDetailError("");
    setActionError("");
    setActionOk("");
    setDecisionReason("");
    setCancelReason("");
    try {
      const res = await api<{ request: ApprovalRequest }>(`/api/approvals/requests/${id}`);
      setSelected(res.request);
    } catch (err) {
      setDetailError(errorMessage(err));
    } finally {
      setDetailLoading(false);
    }
  }

  function applyUpdated(request: ApprovalRequest, message: string) {
    setSelected(request);
    setActionOk(message);
    notify(message);
    reload();
  }

  async function handleApprove(e: FormEvent) {
    e.preventDefault();
    if (!selected) return;
    if (!decisionReason.trim()) {
      setActionError("Indica el motivo de la aprobación.");
      return;
    }
    setBusy(true);
    setActionError("");
    setActionOk("");
    try {
      const res = await api<{ request: ApprovalRequest }>(`/api/approvals/requests/${selected.id}/approve`, {
        method: "POST",
        body: { reason: decisionReason.trim() },
      });
      setDecisionReason("");
      applyUpdated(res.request, "Solicitud aprobada. Otro usuario autorizado debe ejecutarla.");
    } catch (err) {
      setActionError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function handleReject() {
    if (!selected) return;
    if (!decisionReason.trim()) {
      setActionError("Indica el motivo del rechazo.");
      return;
    }
    setBusy(true);
    setActionError("");
    setActionOk("");
    try {
      const res = await api<{ request: ApprovalRequest }>(`/api/approvals/requests/${selected.id}/reject`, {
        method: "POST",
        body: { reason: decisionReason.trim() },
      });
      setDecisionReason("");
      applyUpdated(res.request, "Solicitud rechazada.");
    } catch (err) {
      setActionError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function handleExecute() {
    if (!selected) return;
    setBusy(true);
    setActionError("");
    setActionOk("");
    try {
      const res = await api<{ request: ApprovalRequest; result: { entity_type: string; entity_id: string } }>(
        `/api/approvals/requests/${selected.id}/execute`,
        { method: "POST", body: {} },
      );
      applyUpdated(res.request, `Solicitud ejecutada: ${res.result.entity_type} ${res.result.entity_id}.`);
    } catch (err) {
      setActionError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function handleCancel(e: FormEvent) {
    e.preventDefault();
    if (!selected) return;
    if (!cancelReason.trim()) {
      setActionError("Indica el motivo de la cancelación.");
      return;
    }
    setBusy(true);
    setActionError("");
    setActionOk("");
    try {
      const res = await api<{ request: ApprovalRequest }>(`/api/approvals/requests/${selected.id}/cancel`, {
        method: "POST",
        body: { reason: cancelReason.trim() },
      });
      setCancelReason("");
      applyUpdated(res.request, "Solicitud cancelada.");
    } catch (err) {
      setActionError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  const meta = selected ? STATUS_META[selected.status] ?? { label: selected.status, tone: "neutral" as const } : null;
  const canCancel = Boolean(
    selected &&
      ["pending", "approved"].includes(selected.status) &&
      (selected.requested_by_user_id === user?.id || isOwner),
  );
  const canExecute = Boolean(
    selected &&
      selected.status === "approved" &&
      canWrite &&
      selected.decision &&
      selected.decision.actor_user_id !== user?.id,
  );

  return (
    <div className="module">
      <PageHeader
        eyebrow="Control"
        title="Aprobaciones de cambios sensibles"
        lead="Los cambios manuales de precio, costo, estado, stock mínimo, y las altas de productos y variantes requieren aprobación previa del propietario y ejecución por un usuario autorizado distinto."
      />

      <Panel
        title="Solicitudes"
        eyebrow="Bandeja"
        actions={
          <label className="field" style={{ margin: 0 }}>
            <span className="sr-only">Filtrar por estado</span>
            <select className="select" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
              <option value="">Todos los estados</option>
              <option value="pending">Pendientes</option>
              <option value="approved">Aprobadas</option>
              <option value="rejected">Rechazadas</option>
              <option value="cancelled">Canceladas</option>
              <option value="executed">Ejecutadas</option>
            </select>
          </label>
        }
      >
        <ErrorBanner message={listError} />
        {listLoading ? (
          <Spinner label="Cargando solicitudes..." />
        ) : requests.length === 0 ? (
          <EmptyState title="Sin solicitudes" text="No hay solicitudes de aprobación para mostrar." />
        ) : (
          <div className="table-wrap table-wrap--flush">
            <table className="table">
              <thead>
                <tr>
                  <th>Operación</th>
                  <th>Objetivo</th>
                  <th>Estado</th>
                  <th>Solicitante</th>
                  <th>Solicitada</th>
                  <th>Decisión</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {requests.map((r) => {
                  const m = STATUS_META[r.status] ?? { label: r.status, tone: "neutral" as const };
                  return (
                    <tr key={r.id}>
                      <td>
                        <span className="cell-strong">{operationLabel(r.operation_type)}</span>
                        <span className="cell-sub mono">{r.id}</span>
                      </td>
                      <td className="mono small-text">{r.target_id ?? r.target_type}</td>
                      <td><Badge tone={m.tone}>{m.label}</Badge></td>
                      <td>{r.requested_by_name ?? r.requested_by_user_id}</td>
                      <td>{formatDateTime(r.requested_at)}</td>
                      <td>
                        {r.decision ? (
                          <>
                            <span className="cell-strong">{r.decision.decision === "approved" ? "Aprobada" : "Rechazada"}</span>
                            <span className="cell-sub">{r.decision.actor_name ?? r.decision.actor_user_id} · {formatDateTime(r.decision.decided_at)}</span>
                          </>
                        ) : (
                          <span className="muted">—</span>
                        )}
                      </td>
                      <td className="cell-actions">
                        <button
                          type="button"
                          className="btn btn--small btn--ghost"
                          onClick={() => openRequest(r.id)}
                          disabled={detailLoading}
                        >
                          Ver detalle
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      <ErrorBanner message={detailError} />

      {selected && (
        <Panel
          title={`Solicitud ${selected.id}`}
          eyebrow="Detalle"
          actions={
            <button
              type="button"
              className="btn btn--small btn--ghost"
              onClick={() => { setSelected(null); setActionError(""); setActionOk(""); }}
            >
              Cerrar detalle
            </button>
          }
        >
          <div className="stack">
            <FormSuccess message={actionOk} />
            <ErrorBanner message={actionError} />

            <dl className="detail-list">
              <div className="detail-list__row"><dt>Estado</dt><dd>{meta ? <Badge tone={meta.tone}>{meta.label}</Badge> : selected.status}</dd></div>
              <div className="detail-list__row"><dt>Operación</dt><dd>{operationLabel(selected.operation_type)}</dd></div>
              <div className="detail-list__row"><dt>Objetivo</dt><dd className="mono">{selected.target_type}{selected.target_id ? ` / ${selected.target_id}` : " (nuevo)"}</dd></div>
              <div className="detail-list__row"><dt>Motivo de la solicitud</dt><dd>{selected.reason}</dd></div>
              <div className="detail-list__row"><dt>Solicitante</dt><dd>{selected.requested_by_name ?? selected.requested_by_user_id}</dd></div>
              <div className="detail-list__row"><dt>Fecha de solicitud</dt><dd>{formatDateTime(selected.requested_at)}</dd></div>
              <div className="detail-list__row"><dt>Hash del payload aprobado</dt><dd className="mono small-text">{selected.payload_hash}</dd></div>
              {selected.decision && (
                <>
                  <div className="detail-list__row"><dt>Decisión</dt><dd>{selected.decision.decision === "approved" ? "Aprobada" : "Rechazada"}</dd></div>
                  <div className="detail-list__row"><dt>Aprobador / decisor</dt><dd>{selected.decision.actor_name ?? selected.decision.actor_user_id}</dd></div>
                  <div className="detail-list__row"><dt>Fecha de decisión</dt><dd>{formatDateTime(selected.decision.decided_at)}</dd></div>
                  <div className="detail-list__row"><dt>Motivo de decisión</dt><dd>{selected.decision.reason}</dd></div>
                </>
              )}
              {selected.cancelled_at && (
                <>
                  <div className="detail-list__row"><dt>Cancelada</dt><dd>{formatDateTime(selected.cancelled_at)} · {selected.cancelled_by_user_id}</dd></div>
                  <div className="detail-list__row"><dt>Motivo de cancelación</dt><dd>{selected.cancel_reason || "—"}</dd></div>
                </>
              )}
              {selected.execution && (
                <>
                  <div className="detail-list__row"><dt>Ejecutor</dt><dd>{selected.execution.executed_by_name ?? selected.execution.executed_by_user_id}</dd></div>
                  <div className="detail-list__row"><dt>Fecha de ejecución</dt><dd>{formatDateTime(selected.execution.executed_at)}</dd></div>
                  <div className="detail-list__row"><dt>Resultado</dt><dd>{selected.execution.result} · {selected.execution.result_entity_type} / <span className="mono">{selected.execution.result_entity_id}</span></dd></div>
                </>
              )}
            </dl>

            <div className="content-grid content-grid--even">
              <div className="form form--boxed">
                <ValueList title="Valores actuales al solicitar" values={selected.before} />
              </div>
              <div className="form form--boxed">
                <ValueList title="Valores propuestos (payload aprobado)" values={selected.payload} />
              </div>
            </div>

            {selected.status === "pending" && ownerCanDecide && (
              <form className="form form--boxed" onSubmit={handleApprove}>
                <p className="form__title">Decisión del propietario</p>
                <p className="form__subtitle">La aprobación no ejecuta el cambio. El ejecutor debe ser otro usuario activo con products.write.</p>
                <label className="field">
                  <span className="field__label">Motivo de la decisión *</span>
                  <input className="input" value={decisionReason} onChange={(e) => setDecisionReason(e.target.value)} required />
                </label>
                <div className="form-actions">
                  <button type="submit" className="btn btn--primary" disabled={busy}>{busy ? "Procesando..." : "Aprobar"}</button>
                  <button type="button" className="btn btn--ghost" onClick={handleReject} disabled={busy}>Rechazar</button>
                </div>
              </form>
            )}

            {selected.status === "pending" && !ownerCanDecide && (
              <p className="field__hint">Solo el propietario activo con MFA verificada puede aprobar o rechazar esta solicitud.</p>
            )}

            {selected.status === "approved" && (
              <div className="form form--boxed">
                <p className="form__title">Ejecución</p>
                {canExecute ? (
                  <>
                    <p className="form__subtitle">Se aplicará únicamente el payload aprobado. Si el objeto cambió después de la aprobación, la ejecución será rechazada.</p>
                    <div className="form-actions">
                      <button type="button" className="btn btn--primary" onClick={handleExecute} disabled={busy}>
                        {busy ? "Ejecutando..." : "Ejecutar cambio aprobado"}
                      </button>
                    </div>
                  </>
                ) : (
                  <p className="field__hint">
                    {selected.decision && selected.decision.actor_user_id === user?.id
                      ? "El aprobador no puede ejecutar la misma solicitud; requiere otro usuario activo con products.write."
                      : "Requiere un usuario activo con permiso products.write distinto del aprobador."}
                  </p>
                )}
              </div>
            )}

            {canCancel && (
              <form className="form form--boxed" onSubmit={handleCancel}>
                <p className="form__title">Cancelar solicitud</p>
                <label className="field">
                  <span className="field__label">Motivo de cancelación *</span>
                  <input className="input" value={cancelReason} onChange={(e) => setCancelReason(e.target.value)} required />
                </label>
                <div className="form-actions">
                  <button type="submit" className="btn btn--ghost" disabled={busy}>{busy ? "Procesando..." : "Cancelar solicitud"}</button>
                </div>
              </form>
            )}
          </div>
        </Panel>
      )}
    </div>
  );
}
