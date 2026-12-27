import { useEffect, useState } from "react";
import { api, errorMessage } from "../api";
import { EmptyState, ErrorBanner, Icon, PageHeader, Panel, Spinner, StatusBadge } from "../components";
import { formatDateTime, formatMoney } from "../format";
import { useReload } from "../hooks";
import type { DashboardData } from "../types";

type Props = {
  onNavigate: (id: string) => void;
  can: (permission: string) => boolean;
};

export default function Dashboard({ onNavigate, can }: Props) {
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState("");
  const [loadedVersion, setLoadedVersion] = useState<number | null>(null);
  const [version, reload] = useReload();
  const loading = loadedVersion !== version;

  useEffect(() => {
    let cancelled = false;
    api<DashboardData>("/api/dashboard")
      .then((res) => {
        if (cancelled) return;
        setData(res);
        setError("");
      })
      .catch((err) => {
        if (!cancelled) setError(errorMessage(err));
      })
      .finally(() => {
        if (!cancelled) setLoadedVersion(version);
      });
    return () => {
      cancelled = true;
    };
  }, [version]);

  const quickLinks: { id: string; label: string; desc: string; icon: string; perm: string }[] = [
    { id: "customers", label: "Clientes", desc: "Registrar y buscar por CI", icon: "customers", perm: "customers.read" },
    { id: "catalog", label: "Catálogo", desc: "Productos, tallas y stock", icon: "catalog", perm: "products.read" },
    { id: "sales", label: "Ventas", desc: "Órdenes, pagos y reservas", icon: "orders", perm: "sales.read" },
    { id: "cash", label: "Caja", desc: "Apertura, movimientos y cierre", icon: "cash", perm: "cash.read" },
    { id: "club", label: "MIO MIO CLUB", desc: "Tickets, premios y familia", icon: "club", perm: "club.read" },
  ];

  return (
    <div className="dashboard">
      <PageHeader
        eyebrow="Panel administrativo"
        title="Inicio"
        lead="Resumen operativo del CRM. Los datos mostrados provienen de la base local de desarrollo."
        actions={
          <button type="button" className="btn btn--ghost" onClick={reload} disabled={loading}>
            {loading ? "Actualizando..." : "Actualizar"}
          </button>
        }
      />

      <ErrorBanner message={error} />

      {!data && loading && <Spinner label="Cargando resumen..." />}

      {data && (
        <>
          <div className="stats-grid stats-grid--four">
            <article className="card stat-card">
              <div className="stat-card__top">
                <span className="stat-card__label">Clientes activos</span>
                <span className="stat-card__icon" aria-hidden="true"><Icon name="customers" size={18} /></span>
              </div>
              <p className="stat-card__value">{data.customers_active}</p>
              <p className="stat-card__meta">Registros con CI única en el CRM.</p>
            </article>

            <article className="card stat-card">
              <div className="stat-card__top">
                <span className="stat-card__label">Productos activos</span>
                <span className="stat-card__icon" aria-hidden="true"><Icon name="catalog" size={18} /></span>
              </div>
              <p className="stat-card__value">{data.products_active}</p>
              <p className="stat-card__meta">
                {data.variants_total} variantes · {data.low_stock_count} con stock bajo.
              </p>
            </article>

            <article className="card stat-card">
              <div className="stat-card__top">
                <span className="stat-card__label">Ventas de hoy</span>
                <span className="stat-card__icon" aria-hidden="true"><Icon name="orders" size={18} /></span>
              </div>
              <p className="stat-card__value">{formatMoney(data.orders_today_total_bob)}</p>
              <p className="stat-card__meta">{data.orders_today_count} orden(es) registradas hoy.</p>
            </article>

            <article className="card stat-card">
              <div className="stat-card__top">
                <span className="stat-card__label">Pagos por verificar</span>
                <span className="stat-card__icon" aria-hidden="true"><Icon name="cash" size={18} /></span>
              </div>
              <p className="stat-card__value">{data.pending_payments_count}</p>
              <p className="stat-card__meta">{formatMoney(data.pending_payments_total_bob)} pendientes de verificación.</p>
            </article>

            <article className="card stat-card">
              <div className="stat-card__top">
                <span className="stat-card__label">Caja</span>
                <span className="stat-card__icon" aria-hidden="true"><Icon name="cash" size={18} /></span>
              </div>
              <p className="stat-card__value">{data.cash_open ? "Abierta" : "Cerrada"}</p>
              <p className="stat-card__meta">
                {data.cash_session
                  ? `Apertura ${formatMoney(data.cash_session.opening_amount_bob)} · ${formatDateTime(data.cash_session.opened_at)}`
                  : "No hay una sesión de caja abierta."}
              </p>
            </article>

            <article className="card stat-card">
              <div className="stat-card__top">
                <span className="stat-card__label">MIO MIO CLUB</span>
                <span className="stat-card__icon" aria-hidden="true"><Icon name="club" size={18} /></span>
              </div>
              <p className="stat-card__value">{data.club_members_active}</p>
              <p className="stat-card__meta">Miembros activos del club.</p>
            </article>

            <article className="card stat-card">
              <div className="stat-card__top">
                <span className="stat-card__label">Notificaciones nuevas</span>
                <span className="stat-card__icon" aria-hidden="true"><Icon name="notifications" size={18} /></span>
              </div>
              <p className="stat-card__value">{data.unread_notifications}</p>
              <p className="stat-card__meta">Avisos internos sin leer.</p>
            </article>
          </div>

          <div className="content-grid">
            <Panel title="Accesos rápidos" eyebrow="Módulos" subtitle="Solo se muestran los módulos habilitados para tu rol.">
              <ul className="quick-list">
                {quickLinks
                  .filter((q) => can(q.perm))
                  .map((q) => (
                    <li key={q.id}>
                      <button type="button" className="quick-link" onClick={() => onNavigate(q.id)}>
                        <span className="quick-link__icon" aria-hidden="true"><Icon name={q.icon} size={18} /></span>
                        <span className="quick-link__body">
                          <span className="quick-link__label">{q.label}</span>
                          <span className="quick-link__desc">{q.desc}</span>
                        </span>
                        <Icon name="arrow" size={16} />
                      </button>
                    </li>
                  ))}
              </ul>
            </Panel>

            <Panel title="Órdenes recientes" eyebrow="Ventas" subtitle="Últimas 8 órdenes registradas.">
              {data.recent_orders.length === 0 ? (
                <EmptyState title="Aún no hay órdenes" text="Crea la primera venta desde el módulo Ventas." />
              ) : (
                <div className="table-wrap table-wrap--flush">
                  <table className="table">
                    <thead>
                      <tr>
                        <th>Orden</th>
                        <th>Cliente</th>
                        <th>Estado</th>
                        <th>Total</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.recent_orders.map((o) => (
                        <tr key={o.id}>
                          <td>
                            <span className="mono">{o.order_number}</span>
                            <span className="cell-sub">{formatDateTime(o.created_at)}</span>
                          </td>
                          <td>{o.first_name} {o.last_name}</td>
                          <td><StatusBadge status={o.status} /></td>
                          <td>{formatMoney(o.total_bob)}</td>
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
