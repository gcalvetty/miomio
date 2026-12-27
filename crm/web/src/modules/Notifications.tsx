import { useEffect, useState } from "react";
import { api, errorMessage } from "../api";
import { Badge, EmptyState, ErrorBanner, Icon, PageHeader, Panel, Spinner } from "../components";
import { formatDateTime, statusLabel } from "../format";
import { useReload } from "../hooks";
import type { ModuleProps, NotificationItem } from "../types";

type Counts = { new_count?: number | null; read_count?: number | null; archived_count?: number | null };

const SEVERITY_TONE: Record<string, "info" | "warning" | "danger" | "neutral"> = {
  info: "info",
  important: "warning",
  warning: "danger",
};

export default function Notifications({ can, notify }: ModuleProps) {
  const canWrite = can("notifications.write");
  const [status, setStatus] = useState("");
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [counts, setCounts] = useState<Counts>({});
  const [error, setError] = useState("");
  const [version, reload] = useReload();
  const [busyId, setBusyId] = useState<string | null>(null);
  const requestKey = `${status}::${version}`;
  const [loadedKey, setLoadedKey] = useState<string | null>(null);
  const loading = loadedKey !== requestKey;

  useEffect(() => {
    let cancelled = false;
    const qs = status ? `?status=${encodeURIComponent(status)}` : "";
    api<{ notifications: NotificationItem[]; counts: Counts }>(`/api/notifications${qs}`)
      .then((res) => {
        if (cancelled) return;
        setItems(res.notifications);
        setCounts(res.counts ?? {});
        setError("");
      })
      .catch((err) => { if (!cancelled) setError(errorMessage(err)); })
      .finally(() => { if (!cancelled) setLoadedKey(requestKey); });
    return () => { cancelled = true; };
  }, [status, requestKey]);

  async function changeStatus(id: string, next: "read" | "archived" | "new") {
    setBusyId(id);
    setError("");
    try {
      await api(`/api/notifications/${id}`, { method: "PATCH", body: { status: next } });
      notify(next === "read" ? "Notificación marcada como leída." : next === "archived" ? "Notificación archivada." : "Notificación restaurada.");
      reload();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusyId(null);
    }
  }

  const unread = Number(counts.new_count ?? 0);
  const readCount = Number(counts.read_count ?? 0);
  const archived = Number(counts.archived_count ?? 0);

  return (
    <div className="module">
      <PageHeader
        eyebrow="Notificaciones"
        title="Avisos internos"
        lead="Pagos recibidos, verificaciones, reservas, expiraciones, stock bajo, diferencias de caja y tickets vencidos. Sin proveedor externo de mensajería en esta etapa."
        actions={<button type="button" className="btn btn--ghost" onClick={reload} disabled={loading}>{loading ? "Actualizando..." : "Actualizar"}</button>}
      />

      <div className="stats-grid stats-grid--three">
        <article className="card stat-card">
          <div className="stat-card__top"><span className="stat-card__label">Nuevas</span></div>
          <p className="stat-card__value">{unread}</p>
          <p className="stat-card__meta">Sin leer.</p>
        </article>
        <article className="card stat-card">
          <div className="stat-card__top"><span className="stat-card__label">Leídas</span></div>
          <p className="stat-card__value">{readCount}</p>
          <p className="stat-card__meta">Revisadas por el equipo.</p>
        </article>
        <article className="card stat-card">
          <div className="stat-card__top"><span className="stat-card__label">Archivadas</span></div>
          <p className="stat-card__value">{archived}</p>
          <p className="stat-card__meta">Fuera de la bandeja principal.</p>
        </article>
      </div>

      <div className="tab-bar" role="tablist" aria-label="Filtrar notificaciones">
        {[
          { value: "", label: "Todas" },
          { value: "new", label: "Nuevas" },
          { value: "read", label: "Leídas" },
          { value: "archived", label: "Archivadas" },
        ].map((opt) => (
          <button key={opt.value} type="button" role="tab" aria-selected={status === opt.value} className={`tab ${status === opt.value ? "tab--active" : ""}`} onClick={() => setStatus(opt.value)}>
            {opt.label}
          </button>
        ))}
      </div>

      <Panel title="Bandeja" eyebrow="Avisos">
        <ErrorBanner message={error} />
        {loading ? (
          <Spinner label="Cargando notificaciones..." />
        ) : items.length === 0 ? (
          <EmptyState title="Sin notificaciones" text="No hay avisos para el filtro seleccionado." />
        ) : (
          <ul className="module-list">
            {items.map((n) => (
              <li key={n.id} className="module-list__item">
                <div className="module-list__button module-list__button--static">
                  <span className="module-list__icon" aria-hidden="true"><Icon name="notifications" size={18} /></span>
                  <span className="module-list__content">
                    <span className="module-list__name">{n.title}</span>
                    <span className="module-list__desc">{n.body}</span>
                    <span className="cell-sub">{formatDateTime(n.created_at)} · {n.type}{n.entity_type ? ` · ${n.entity_type}` : ""}</span>
                  </span>
                  <span className="module-list__meta">
                    <Badge tone={SEVERITY_TONE[n.severity] ?? "neutral"}>{n.severity}</Badge>
                    <Badge tone={n.status === "new" ? "warning" : n.status === "read" ? "info" : "neutral"}>{statusLabel(n.status)}</Badge>
                    {canWrite && n.status !== "read" && (
                      <button type="button" className="btn btn--small btn--ghost" disabled={busyId === n.id} onClick={() => changeStatus(n.id, "read")}>Marcar leída</button>
                    )}
                    {canWrite && n.status !== "archived" && (
                      <button type="button" className="btn btn--small btn--ghost" disabled={busyId === n.id} onClick={() => changeStatus(n.id, "archived")}>Archivar</button>
                    )}
                    {canWrite && n.status === "archived" && (
                      <button type="button" className="btn btn--small btn--ghost" disabled={busyId === n.id} onClick={() => changeStatus(n.id, "new")}>Restaurar</button>
                    )}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}
