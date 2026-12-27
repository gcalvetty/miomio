import { useEffect, useState } from "react";
import { api, errorMessage } from "../api";
import { EmptyState, ErrorBanner, Icon, PageHeader, Panel, Spinner, StatusBadge } from "../components";
import { formatDate, formatDateTime, formatMoney, methodLabel, monthStartInputValue, statusLabel, todayInputValue } from "../format";
import type { ReportSummary } from "../types";

export default function Reports() {
  const [from, setFrom] = useState(monthStartInputValue());
  const [to, setTo] = useState(todayInputValue());
  const [applied, setApplied] = useState({ from: monthStartInputValue(), to: todayInputValue() });
  const [data, setData] = useState<ReportSummary | null>(null);
  const [error, setError] = useState("");
  const requestKey = `${applied.from}::${applied.to}`;
  const [loadedKey, setLoadedKey] = useState<string | null>(null);
  const loading = loadedKey !== requestKey;

  useEffect(() => {
    let cancelled = false;
    const qs = new URLSearchParams({ from: applied.from, to: applied.to }).toString();
    api<ReportSummary>(`/api/reports/summary?${qs}`)
      .then((res) => {
        if (cancelled) return;
        setData(res);
        setError("");
      })
      .catch((err) => { if (!cancelled) setError(errorMessage(err)); })
      .finally(() => { if (!cancelled) setLoadedKey(requestKey); });
    return () => { cancelled = true; };
  }, [applied, requestKey]);

  const exportHref = (type: string) => `/api/reports/export?type=${type}&from=${encodeURIComponent(applied.from)}&to=${encodeURIComponent(applied.to)}`;

  return (
    <div className="module">
      <PageHeader
        eyebrow="Reportes"
        title="Reportes de ventas y caja"
        lead="Resumen por rango de fechas. Los montos se expresan en bolivianos enteros; la exportación CSV descarga el detalle del reporte."
        actions={<button type="button" className="btn btn--ghost" onClick={() => setApplied({ from, to })} disabled={loading}>{loading ? "Cargando..." : "Aplicar rango"}</button>}
      />

      <Panel title="Rango de fechas" eyebrow="Filtro">
        <form className="search-form" onSubmit={(e) => { e.preventDefault(); setApplied({ from, to }); }}>
          <label className="field field--inline">
            <span className="field__label">Desde</span>
            <input className="input" type="date" value={from} onChange={(e) => setFrom(e.target.value)} required />
          </label>
          <label className="field field--inline">
            <span className="field__label">Hasta</span>
            <input className="input" type="date" value={to} onChange={(e) => setTo(e.target.value)} required />
          </label>
          <button type="submit" className="btn btn--primary"><Icon name="search" size={16} /> Consultar</button>
        </form>
      </Panel>

      <ErrorBanner message={error} />
      {loading && !data && <Spinner />}

      {data && (
        <>
          <div className="stats-grid stats-grid--four">
            <article className="card stat-card">
              <div className="stat-card__top"><span className="stat-card__label">Ventas del rango</span></div>
              <p className="stat-card__value">{formatMoney(data.totals.total_sales)}</p>
              <p className="stat-card__meta">{data.totals.orders_count} orden(es) no canceladas ni expiradas.</p>
            </article>
            <article className="card stat-card">
              <div className="stat-card__top"><span className="stat-card__label">Cobrado verificado</span></div>
              <p className="stat-card__value">{formatMoney(data.totals.verified_collected)}</p>
              <p className="stat-card__meta">Pagos verificados: {formatMoney(data.totals.payments_verified_bob)}</p>
            </article>
            <article className="card stat-card">
              <div className="stat-card__top"><span className="stat-card__label">Pendiente recibido</span></div>
              <p className="stat-card__value">{formatMoney(data.totals.pending_received)}</p>
              <p className="stat-card__meta">Pagos sin verificar: {formatMoney(data.totals.payments_received_unverified_bob)}</p>
            </article>
            <article className="card stat-card">
              <div className="stat-card__top"><span className="stat-card__label">Gastos y diferencia de caja</span></div>
              <p className="stat-card__value">{formatMoney(data.totals.expenses_bob)}</p>
              <p className="stat-card__meta">
                {data.totals.expenses_bob > 0 ? `${data.expenses.count} gasto(s). ` : ""}
                Diferencia acumulada de cierres: {formatMoney(data.totals.cash_difference_bob)}.
              </p>
            </article>
          </div>

          <div className="content-grid">
            <Panel
              title="Ventas por día"
              eyebrow="Serie"
              actions={<a className="btn btn--small btn--ghost" href={exportHref("sales_by_day")} target="_blank" rel="noreferrer">Exportar CSV</a>}
            >
              {data.sales_by_day.length === 0 ? (
                <EmptyState title="Sin ventas en el rango" />
              ) : (
                <div className="table-wrap table-wrap--flush">
                  <table className="table">
                    <thead><tr><th>Día</th><th>Órdenes</th><th>Total</th><th>Verificado</th></tr></thead>
                    <tbody>
                      {data.sales_by_day.map((d) => (
                        <tr key={d.day}>
                          <td>{d.day}</td>
                          <td>{d.orders_count}</td>
                          <td>{formatMoney(d.total_bob)}</td>
                          <td>{formatMoney(d.verified_bob)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Panel>

            <Panel
              title="Ventas por categoría"
              eyebrow="Rubros"
              actions={<a className="btn btn--small btn--ghost" href={exportHref("sales_by_category")} target="_blank" rel="noreferrer">Exportar CSV</a>}
            >
              {data.sales_by_category.length === 0 ? (
                <EmptyState title="Sin ventas por categoría" />
              ) : (
                <div className="table-wrap table-wrap--flush">
                  <table className="table">
                    <thead><tr><th>Categoría</th><th>Unidades</th><th>Total</th></tr></thead>
                    <tbody>
                      {data.sales_by_category.map((c) => (
                        <tr key={c.category_code}>
                          <td>{c.category_name}</td>
                          <td>{c.units}</td>
                          <td>{formatMoney(c.total_bob)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Panel>

            <Panel
              title="Pagos por estado"
              eyebrow="Cobros"
              actions={<a className="btn btn--small btn--ghost" href={exportHref("payments")} target="_blank" rel="noreferrer">Exportar CSV</a>}
            >
              {data.payments_by_status.length === 0 ? (
                <EmptyState title="Sin pagos en el rango" />
              ) : (
                <div className="table-wrap table-wrap--flush">
                  <table className="table">
                    <thead><tr><th>Método</th><th>Estado</th><th>Cantidad</th><th>Total</th></tr></thead>
                    <tbody>
                      {data.payments_by_status.map((p) => (
                        <tr key={`${p.method}-${p.status}`}>
                          <td>{methodLabel(p.method)}</td>
                          <td><StatusBadge status={p.status} /></td>
                          <td>{p.count}</td>
                          <td>{formatMoney(p.total_bob)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Panel>

            <Panel
              title="Cierres de caja"
              eyebrow="Arqueos"
              actions={<a className="btn btn--small btn--ghost" href={exportHref("cash_sessions")} target="_blank" rel="noreferrer">Exportar CSV</a>}
            >
              {data.cash_sessions.length === 0 ? (
                <EmptyState title="Sin cierres de caja en el rango" />
              ) : (
                <div className="table-wrap table-wrap--flush">
                  <table className="table">
                    <thead><tr><th>Cierre</th><th>Estado</th><th>Esperado</th><th>Contado</th><th>Diferencia</th></tr></thead>
                    <tbody>
                      {data.cash_sessions.map((s) => (
                        <tr key={s.id}>
                          <td>{formatDate(s.closed_at ?? s.opened_at)}<span className="cell-sub">{formatDateTime(s.opened_at)}</span></td>
                          <td><StatusBadge status={s.status} /></td>
                          <td>{formatMoney(s.expected_amount_bob)}</td>
                          <td>{formatMoney(s.closing_counted_bob)}</td>
                          <td>{formatMoney(s.difference_bob)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Panel>
          </div>
          <p className="hint">Rango consultado: {formatDateTime(data.range.from)} — {formatDateTime(data.range.to)}. Estados: {statusLabel("paid")}, {statusLabel("verified")}.</p>
        </>
      )}
    </div>
  );
}
