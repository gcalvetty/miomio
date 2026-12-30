import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { api, errorMessage } from "../api";
import { Badge, EmptyState, ErrorBanner, FormError, Icon, PageHeader, Panel, Spinner, StatusBadge } from "../components";
import { formatDateTime, formatMoney, methodLabel } from "../format";
import { useReload } from "../hooks";
import type { CashMovement, CashSession, CashTotals, ModuleProps } from "../types";

type CurrentResponse = {
  session: CashSession | null;
  movements: CashMovement[];
  totals: CashTotals | null;
};

export default function Cash({ can, notify }: ModuleProps) {
  const canWrite = can("cash.write");

  const [current, setCurrent] = useState<CurrentResponse | null>(null);
  const [sessions, setSessions] = useState<CashSession[]>([]);
  const [loadedVersion, setLoadedVersion] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [version, reload] = useReload();
  const loading = loadedVersion !== version;

  const [openAmount, setOpenAmount] = useState("0");
  const [openNotes, setOpenNotes] = useState("");
  const [openError, setOpenError] = useState("");
  const [openSaving, setOpenSaving] = useState(false);

  const [movType, setMovType] = useState<"income" | "expense">("expense");
  const [movMethod, setMovMethod] = useState<"cash" | "qr">("cash");
  const [movCategory, setMovCategory] = useState("");
  const [movAmount, setMovAmount] = useState("");
  const [movDescription, setMovDescription] = useState("");
  const [movError, setMovError] = useState("");
  const [movSaving, setMovSaving] = useState(false);

  const [closeCounted, setCloseCounted] = useState("");
  const [closeNotes, setCloseNotes] = useState("");
  const [closeError, setCloseError] = useState("");
  const [closeSaving, setCloseSaving] = useState(false);
  const [closeResult, setCloseResult] = useState<CashSession | null>(null);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      api<CurrentResponse>("/api/cash/current"),
      api<{ sessions: CashSession[] }>("/api/cash/sessions"),
    ])
      .then(([cur, ses]) => {
        if (cancelled) return;
        setCurrent(cur);
        setSessions(ses.sessions);
        setError("");
      })
      .catch((err) => {
        if (!cancelled) setError(errorMessage(err));
      })
      .finally(() => {
        if (!cancelled) setLoadedVersion(version);
      });
    return () => { cancelled = true; };
  }, [version]);

  async function handleOpen(e: FormEvent) {
    e.preventDefault();
    setOpenSaving(true);
    setOpenError("");
    try {
      await api("/api/cash/open", { method: "POST", body: { opening_amount_bob: Number(openAmount || 0), notes: openNotes } });
      setOpenNotes("");
      setCloseResult(null);
      notify("Caja abierta.");
      reload();
    } catch (err) {
      setOpenError(errorMessage(err));
    } finally {
      setOpenSaving(false);
    }
  }

  async function handleMovement(e: FormEvent) {
    e.preventDefault();
    setMovSaving(true);
    setMovError("");
    try {
      await api("/api/cash/movements", {
        method: "POST",
        body: {
          movement_type: movType,
          method: movMethod,
          category: movCategory.trim() || undefined,
          amount_bob: Number(movAmount || 0),
          description: movDescription.trim() || undefined,
        },
      });
      setMovAmount("");
      setMovDescription("");
      setMovCategory("");
      notify("Movimiento registrado.");
      reload();
    } catch (err) {
      setMovError(errorMessage(err));
    } finally {
      setMovSaving(false);
    }
  }

  async function handleClose(e: FormEvent) {
    e.preventDefault();
    setCloseSaving(true);
    setCloseError("");
    try {
      const res = await api<{ ok: boolean; session: CashSession }>("/api/cash/close", {
        method: "POST",
        body: { closing_counted_bob: Number(closeCounted || 0), notes: closeNotes.trim() || undefined },
      });
      setCloseResult(res.session);
      setCloseCounted("");
      setCloseNotes("");
      notify("Caja cerrada.");
      reload();
    } catch (err) {
      setCloseError(errorMessage(err));
    } finally {
      setCloseSaving(false);
    }
  }

  const session = current?.session ?? null;
  const totals = current?.totals ?? null;
  const expectedPreview = session && totals ? Number(session.opening_amount_bob) + totals.income_cash - totals.expense_cash : 0;
  const countedNum = Number(closeCounted || 0);
  const diffPreview = countedNum - expectedPreview;

  return (
    <div className="module">
      <PageHeader
        eyebrow="Caja"
        title="Caja y movimientos"
        lead="Apertura, ingresos, gastos y cierre con conteo. El arqueo compara el efectivo esperado contra lo contado; la caja abierta se cierra automáticamente a las 22:00 (hora de Bolivia) si no hubo cierre manual."
        actions={<button type="button" className="btn btn--ghost" onClick={reload} disabled={loading}>{loading ? "Actualizando..." : "Actualizar"}</button>}
      />
      <ErrorBanner message={error} />
      {loading && !current && <Spinner />}

      {closeResult && (
        <Panel title="Cierre registrado" eyebrow="Resultado">
          <dl className="detail-list">
            <div className="detail-list__row"><dt>Esperado</dt><dd>{formatMoney(closeResult.expected_amount_bob)}</dd></div>
            <div className="detail-list__row"><dt>Contado</dt><dd>{formatMoney(closeResult.closing_counted_bob)}</dd></div>
            <div className="detail-list__row">
              <dt>Diferencia</dt>
              <dd>
                <Badge tone={Number(closeResult.difference_bob) === 0 ? "success" : "danger"}>
                  {formatMoney(closeResult.difference_bob)}
                </Badge>
              </dd>
            </div>
          </dl>
        </Panel>
      )}

      {current && !session && (
        <div className="content-grid">
          <Panel title="No hay caja abierta" eyebrow="Sesión actual" subtitle="Abre la caja para registrar ingresos, gastos y pagos verificados.">
            {canWrite ? (
              <form className="form" onSubmit={handleOpen}>
                <div className="form-grid">
                  <label className="field">
                    <span className="field__label">Monto de apertura (Bs) *</span>
                    <input className="input" type="number" min={0} step={1} value={openAmount} onChange={(e) => setOpenAmount(e.target.value)} required />
                  </label>
                  <label className="field">
                    <span className="field__label">Notas</span>
                    <input className="input" value={openNotes} onChange={(e) => setOpenNotes(e.target.value)} placeholder="Ej: apertura turno mañana" />
                  </label>
                </div>
                <FormError message={openError} />
                <div className="form-actions">
                  <button type="submit" className="btn btn--primary" disabled={openSaving}>{openSaving ? "Abriendo..." : "Abrir caja"}</button>
                </div>
              </form>
            ) : (
              <EmptyState title="Caja cerrada" text="Tu rol puede consultar caja, pero no abrirla." />
            )}
          </Panel>
          <Panel title="Mientras la caja esté abierta" eyebrow="Reglas">
            <ul className="plain-list">
              <li>Los pagos verificados (efectivo o QR) se registran como ingreso de caja.</li>
              <li>Los gastos e ingresos manuales requieren descripción y método.</li>
              <li>El cierre calcula efectivo esperado = apertura + ingresos efectivo − gastos efectivo.</li>
              <li>Una diferencia distinta de cero genera una notificación interna.</li>
              <li>Cierre automático: a las 22:00 (hora de Bolivia) la caja abierta se cierra con el efectivo esperado y notifica para el conteo físico de conciliación.</li>
            </ul>
          </Panel>
        </div>
      )}

      {current && session && (
        <>
          <div className="stats-grid stats-grid--four">
            <article className="card stat-card">
              <div className="stat-card__top"><span className="stat-card__label">Sesión</span><StatusBadge status={session.status} /></div>
              <p className="stat-card__value">{formatMoney(session.opening_amount_bob)}</p>
              <p className="stat-card__meta">Apertura · {formatDateTime(session.opened_at)}</p>
            </article>
            <article className="card stat-card">
              <div className="stat-card__top"><span className="stat-card__label">Efectivo esperado</span><Icon name="cash" size={18} /></div>
              <p className="stat-card__value">{formatMoney(expectedPreview)}</p>
              <p className="stat-card__meta">Apertura + ingresos − gastos en efectivo.</p>
            </article>
            <article className="card stat-card">
              <div className="stat-card__top"><span className="stat-card__label">Ingresos</span></div>
              <p className="stat-card__value">{formatMoney(totals?.total_income ?? 0)}</p>
              <p className="stat-card__meta">Efectivo {formatMoney(totals?.income_cash)} · QR {formatMoney(totals?.income_qr)}</p>
            </article>
            <article className="card stat-card">
              <div className="stat-card__top"><span className="stat-card__label">Gastos</span></div>
              <p className="stat-card__value">{formatMoney(totals?.total_expense ?? 0)}</p>
              <p className="stat-card__meta">Efectivo {formatMoney(totals?.expense_cash)} · QR {formatMoney(totals?.expense_qr)}</p>
            </article>
          </div>

            <Panel title="Movimientos de la sesión" eyebrow="Detalle" subtitle={`${current.movements.length} movimiento(s).`}>
              {current.movements.length === 0 ? (
                <EmptyState title="Sin movimientos" text="Registra un ingreso, gasto o verifica un pago." />
              ) : (
                <div className="table-wrap table-wrap--flush">
                  <table className="table">
                    <thead>
                      <tr><th>Hora</th><th>Tipo</th><th>Categoría</th><th>Método</th><th>Monto</th><th>Descripción</th></tr>
                    </thead>
                    <tbody>
                      {current.movements.map((m) => (
                        <tr key={m.id}>
                          <td>{formatDateTime(m.created_at)}</td>
                          <td><Badge tone={m.movement_type === "income" ? "success" : "danger"}>{m.movement_type === "income" ? "Ingreso" : "Gasto"}</Badge></td>
                          <td>{m.category}</td>
                          <td>{methodLabel(m.method)}</td>
                          <td>{formatMoney(m.amount_bob)}</td>
                          <td>{m.description || "—"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Panel>

            {canWrite && (
              <div className="content-grid content-grid--even">
                <Panel title="Registrar movimiento" eyebrow="Manual">
                  <form className="form" onSubmit={handleMovement}>
                    <div className="form-grid">
                      <label className="field">
                        <span className="field__label">Tipo *</span>
                        <select className="select" value={movType} onChange={(e) => setMovType(e.target.value as "income" | "expense")}>
                          <option value="expense">Gasto</option>
                          <option value="income">Ingreso</option>
                        </select>
                      </label>
                      <label className="field">
                        <span className="field__label">Método *</span>
                        <select className="select" value={movMethod} onChange={(e) => setMovMethod(e.target.value as "cash" | "qr")}>
                          <option value="cash">Efectivo</option>
                          <option value="qr">QR</option>
                        </select>
                      </label>
                      <label className="field">
                        <span className="field__label">Monto (Bs) *</span>
                        <input className="input" type="number" min={1} step={1} value={movAmount} onChange={(e) => setMovAmount(e.target.value)} required />
                      </label>
                      <label className="field">
                        <span className="field__label">Categoría</span>
                        <input className="input" value={movCategory} onChange={(e) => setMovCategory(e.target.value)} placeholder={movType === "expense" ? "gasto_operativo" : "otros_ingresos"} />
                      </label>
                    </div>
                    <label className="field">
                      <span className="field__label">Descripción</span>
                      <input className="input" value={movDescription} onChange={(e) => setMovDescription(e.target.value)} />
                    </label>
                    <FormError message={movError} />
                    <div className="form-actions">
                      <button type="submit" className="btn btn--primary" disabled={movSaving}>{movSaving ? "Registrando..." : "Registrar movimiento"}</button>
                    </div>
                  </form>
                </Panel>

                <Panel title="Cerrar caja" eyebrow="Arqueo" subtitle="Ingresa el efectivo contado al final del turno.">
                  <form className="form" onSubmit={handleClose}>
                    <div className="form-grid">
                      <label className="field">
                        <span className="field__label">Efectivo contado (Bs) *</span>
                        <input className="input" type="number" min={0} step={1} value={closeCounted} onChange={(e) => setCloseCounted(e.target.value)} required placeholder={String(expectedPreview)} />
                      </label>
                      <div className="field">
                        <span className="field__label">Diferencia estimada</span>
                        <p className="static-value">
                          <Badge tone={closeCounted === "" ? "neutral" : diffPreview === 0 ? "success" : "danger"}>{formatMoney(diffPreview)}</Badge>
                        </p>
                        <span className="field__hint">Esperado: {formatMoney(expectedPreview)}</span>
                      </div>
                    </div>
                    <label className="field">
                      <span className="field__label">Notas de cierre</span>
                      <input className="input" value={closeNotes} onChange={(e) => setCloseNotes(e.target.value)} />
                    </label>
                    <FormError message={closeError} />
                    <div className="form-actions">
                      <button type="submit" className="btn btn--primary" disabled={closeSaving}>{closeSaving ? "Cerrando..." : "Cerrar caja"}</button>
                      <button type="button" className="btn btn--ghost" onClick={() => setCloseCounted(String(expectedPreview))}>Usar esperado</button>
                    </div>
                  </form>
                </Panel>
              </div>
            )}
        </>
      )}

      <Panel title="Historial de sesiones" eyebrow="Cierres" subtitle="Últimas 100 sesiones de caja.">
        {sessions.length === 0 ? (
          <EmptyState title="Sin sesiones registradas" />
        ) : (
          <div className="table-wrap table-wrap--flush">
            <table className="table">
              <thead>
                <tr><th>Apertura</th><th>Cierre</th><th>Estado</th><th>Apertura Bs</th><th>Esperado</th><th>Contado</th><th>Diferencia</th><th>Responsable</th></tr>
              </thead>
              <tbody>
                {sessions.map((s) => (
                  <tr key={s.id}>
                    <td>{formatDateTime(s.opened_at)}</td>
                    <td>{formatDateTime(s.closed_at)}</td>
                    <td><StatusBadge status={s.status} /></td>
                    <td>{formatMoney(s.opening_amount_bob)}</td>
                    <td>{s.expected_amount_bob !== null && s.expected_amount_bob !== undefined ? formatMoney(s.expected_amount_bob) : "—"}</td>
                    <td>{s.closing_counted_bob !== null && s.closing_counted_bob !== undefined ? formatMoney(s.closing_counted_bob) : "—"}</td>
                    <td>
                      {s.difference_bob !== null && s.difference_bob !== undefined
                        ? <Badge tone={Number(s.difference_bob) === 0 ? "success" : "danger"}>{formatMoney(s.difference_bob)}</Badge>
                        : "—"}
                    </td>
                    <td>
                      {s.opened_by_name || "—"}
                      {s.closed_by_name ? <span className="cell-sub">Cierra: {s.closed_by_name}</span> : null}
                      {s.auto_closed ? <span className="cell-sub">Cierre automático</span> : null}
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
