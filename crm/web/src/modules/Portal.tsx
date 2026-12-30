import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { ApiClientError, api, errorMessage } from "../api";
import { Badge, EmptyState, ErrorBanner, FormError, Icon, Panel, Spinner, StatusBadge } from "../components";
import { formatDateTime, formatMoney, fullName } from "../format";
import type { PortalMe } from "../types";

type OtpRequestResponse = {
  ok: boolean;
  message: string;
  delivery?: string;
  expires_in_minutes?: number;
  dev_code?: string;
  dev_note?: string;
};

export default function Portal({ onExit }: { onExit: () => void }) {
  const [checking, setChecking] = useState(true);
  const [me, setMe] = useState<PortalMe | null>(null);
  const [phone, setPhone] = useState("");
  const [requested, setRequested] = useState<OtpRequestResponse | null>(null);
  const [code, setCode] = useState("");
  const [sending, setSending] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");

  useEffect(() => {
    let cancelled = false;
    api<PortalMe>("/api/portal/me")
      .then((res) => { if (!cancelled) setMe(res); })
      .catch(() => undefined)
      .finally(() => { if (!cancelled) setChecking(false); });
    return () => { cancelled = true; };
  }, []);

  async function handleRequest(e: FormEvent) {
    e.preventDefault();
    setSending(true);
    setError("");
    setInfo("");
    try {
      const res = await api<OtpRequestResponse>("/api/portal/otp/request", { method: "POST", body: { phone } });
      setRequested(res);
      if (res.dev_code) {
        setCode(res.dev_code);
        setInfo(`Código de desarrollo generado (visible solo en entorno local): ${res.dev_code}. Vence en ${res.expires_in_minutes ?? 10} minutos.`);
      } else {
        setInfo(res.message);
      }
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSending(false);
    }
  }

  async function handleVerify(e: FormEvent) {
    e.preventDefault();
    setVerifying(true);
    setError("");
    try {
      await api("/api/portal/otp/verify", { method: "POST", body: { phone, code } });
      const meRes = await api<PortalMe>("/api/portal/me");
      setMe(meRes);
      setRequested(null);
      setCode("");
      setInfo("");
      setError("");
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 401) {
        setError("Código incorrecto. Revisa el código o solicita uno nuevo.");
      } else {
        setError(errorMessage(err));
      }
    } finally {
      setVerifying(false);
    }
  }

  async function handleLogout() {
    try {
      await api("/api/portal/logout", { method: "POST", body: {} });
    } catch {
      /* ignore */
    }
    setMe(null);
    setRequested(null);
    setCode("");
    setPhone("");
    setInfo("");
    setError("");
  }

  if (checking) {
    return (
      <div className="portal-shell">
        <Spinner label="Verificando sesión del portal..." />
      </div>
    );
  }

  if (!me) {
    return (
      <div className="portal-shell">
        <div className="portal-card card">
          <div className="portal-brand">
            <div className="brand-mark" aria-hidden="true"><span className="brand-mark__dot" /></div>
            <div>
              <span className="brand-name">MÍO MÍO</span>
              <span className="brand-sub">Portal de clientes</span>
            </div>
          </div>
          <h1 className="portal-title">Consulta tus compras y tu club</h1>
          <p className="portal-lead">
            Ingresa con tu número de teléfono registrado. Te enviaremos un código de un solo uso para confirmar tu identidad.
          </p>

          <ErrorBanner message={error} />
          {info && <p className="notice notice--info" role="status">{info}</p>}

          <form className="form" onSubmit={handleRequest}>
            <label className="field">
              <span className="field__label">Teléfono registrado *</span>
              <input className="input" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Ej: 71111111" inputMode="tel" required />
            </label>
            <div className="form-actions">
              <button type="submit" className="btn btn--primary" disabled={sending}>{sending ? "Solicitando..." : requested ? "Reenviar código" : "Solicitar código"}</button>
            </div>
          </form>

          {requested && (
            <form className="form form--boxed" onSubmit={handleVerify}>
              <p className="form__title">Ingresa el código</p>
              {requested.delivery === "pending_provider" && !requested.dev_code && (
                <p className="hint">El envío por SMS/WhatsApp aún no está integrado. En producción se conectará un proveedor autorizado; en desarrollo el código se muestra aquí.</p>
              )}
              <label className="field">
                <span className="field__label">Código de 6 dígitos *</span>
                <input className="input mono" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))} inputMode="numeric" pattern="\d{6}" placeholder="000000" required />
              </label>
              <FormError message={error} />
              <div className="form-actions">
                <button type="submit" className="btn btn--primary" disabled={verifying || code.length !== 6}>{verifying ? "Verificando..." : "Verificar e ingresar"}</button>
              </div>
            </form>
          )}

          <div className="portal-footer">
            <p className="hint">El código vence a los 10 minutos, admite 5 intentos y máximo 5 solicitudes por hora.</p>
            <button type="button" className="btn btn--ghost btn--small" onClick={onExit}>Acceso administrativo del CRM</button>
          </div>
        </div>
      </div>
    );
  }

  const activeTickets = me.club.tickets.filter((t) => t.status === "active").length;

  return (
    <div className="portal-shell portal-shell--wide">
      <div className="portal-topbar">
        <div className="portal-brand">
          <div className="brand-mark" aria-hidden="true"><span className="brand-mark__dot" /></div>
          <div>
            <span className="brand-name">MÍO MÍO</span>
            <span className="brand-sub">Portal de clientes</span>
          </div>
        </div>
        <div className="action-row">
          <button type="button" className="btn btn--ghost btn--small" onClick={handleLogout}>Cerrar sesión</button>
          <button type="button" className="btn btn--ghost btn--small" onClick={onExit}>Acceso administrativo</button>
        </div>
      </div>

      <div className="portal-content">
        <div className="page-header">
          <p className="eyebrow">Hola de nuevo</p>
          <h1 className="page-title">{fullName(me.customer.first_name, me.customer.last_name)}</h1>
          <p className="page-lead">CI {me.customer.ci} · Teléfono {me.customer.phone}{me.customer.email ? ` · ${me.customer.email}` : ""}</p>
        </div>

        <div className="stats-grid stats-grid--three">
          <article className="card stat-card">
            <div className="stat-card__top"><span className="stat-card__label">Mis órdenes</span><Icon name="orders" size={18} /></div>
            <p className="stat-card__value">{me.orders.length}</p>
            <p className="stat-card__meta">Compras registradas en tu historial.</p>
          </article>
          <article className="card stat-card">
            <div className="stat-card__top"><span className="stat-card__label">MIO MIO CLUB</span><Icon name="club" size={18} /></div>
            <p className="stat-card__value">{me.club.member ? me.club.member.public_code : "Sin afiliación"}</p>
            <p className="stat-card__meta">{me.club.member ? `${activeTickets} ticket(s) activo(s) · ${me.club.rewards.length} premio(s)` : "Se crea automáticamente con tu primera compra pagada."}</p>
          </article>
          <article className="card stat-card">
            <div className="stat-card__top"><span className="stat-card__label">Familia</span><Icon name="users" size={18} /></div>
            <p className="stat-card__value">{me.family.related_members.length + me.family.shared_by_primaries.length}</p>
            <p className="stat-card__meta">Vínculos con saldos compartidos autorizados.</p>
          </article>
        </div>

        <div className="content-grid">
          <Panel title="Mis órdenes" eyebrow="Historial" subtitle="Estado y detalle de tus compras.">
            {me.orders.length === 0 ? (
              <EmptyState title="Aún no tienes órdenes" />
            ) : (
              <div className="stack">
                {me.orders.map((o) => (
                  <article key={o.id} className="order-card">
                    <div className="order-card__head">
                      <div>
                        <p className="mono cell-strong">{o.order_number}</p>
                        <p className="cell-sub">{formatDateTime(o.created_at)}</p>
                      </div>
                      <div className="order-card__amounts">
                        <StatusBadge status={o.status} />
                        <p className="order-card__total">{formatMoney(o.total_bob)}</p>
                      </div>
                    </div>
                    <p className="hint">Pagado verificado: {formatMoney(o.amount_paid_verified_bob)} · Pendiente: {formatMoney(o.amount_pending_bob)}{Number(o.discount_bob) > 0 ? ` · Descuento: ${formatMoney(o.discount_bob)}` : ""}</p>
                    <ul className="order-items">
                      {(o.items ?? []).map((it, idx) => (
                        <li key={idx}>
                          <span>{it.quantity} × {it.product_name_snapshot}</span>
                          <span className="muted">{it.variant_label_snapshot || ""}</span>
                          <span>{formatMoney(it.line_total_bob)}</span>
                        </li>
                      ))}
                    </ul>
                  </article>
                ))}
              </div>
            )}
          </Panel>

          <div className="stack">
            <Panel title="MIO MIO CLUB" eyebrow="Beneficios" subtitle="Tus tickets y premios.">
              {!me.club.member ? (
                <EmptyState title="Todavía no eres miembro" text="Tu afiliación se crea automáticamente al completar una compra pagada." />
              ) : (
                <>
                  <dl className="detail-list">
                    <div className="detail-list__row"><dt>Código de miembro</dt><dd className="mono">{me.club.member.public_code}</dd></div>
                    <div className="detail-list__row"><dt>Estado</dt><dd><StatusBadge status={me.club.member.status} /></dd></div>
                    <div className="detail-list__row"><dt>Miembro desde</dt><dd>{formatDateTime(me.club.member.joined_at)}</dd></div>
                    <div className="detail-list__row"><dt>Tickets activos</dt><dd>{activeTickets}</dd></div>
                  </dl>
                  <p className="form__subtitle">Tickets</p>
                  {me.club.tickets.length === 0 ? (
                    <p className="hint">Sin tickets registrados.</p>
                  ) : (
                    <ul className="plain-list">
                      {me.club.tickets.slice(0, 10).map((t) => (
                        <li key={t.id}>
                          <span>Ganado {formatDateTime(t.earned_at)}</span>{" "}
                          <Badge tone={t.status === "active" ? "success" : t.status === "expired" ? "danger" : "info"}>{t.status}</Badge>
                          <span className="cell-sub">Vence {formatDateTime(t.expires_at)}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                  <p className="form__subtitle">Premios</p>
                  {me.club.rewards.length === 0 ? (
                    <p className="hint">Sin premios disponibles.</p>
                  ) : (
                    <ul className="plain-list">
                      {me.club.rewards.map((r) => (
                        <li key={r.id}>
                          <span>{r.description}</span>
                          <span className="cell-sub">{r.reward_type} · {formatMoney(r.value_bob)} · {formatDateTime(r.created_at)}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </>
              )}
            </Panel>

            <Panel title="Familia" eyebrow="Saldos compartidos" subtitle="Solo se muestran saldos compartidos autorizados, nunca historial de compras de terceros.">
              {me.family.related_members.length === 0 && me.family.shared_by_primaries.length === 0 ? (
                <EmptyState title="Sin vínculos familiares" />
              ) : (
                <ul className="plain-list">
                  {me.family.related_members.map((f) => (
                    <li key={f.link_id}>
                      <span><strong>{fullName(f.first_name, f.last_name)}</strong>{f.relation_label ? ` (${f.relation_label})` : ""}{f.public_code ? ` · ${f.public_code}` : ""}</span>
                      <span className="cell-sub">
                        {f.shared_balances ? `${f.shared_balances.active_tickets} ticket(s) · ${f.shared_balances.rewards_available} premio(s)` : "Sin saldos compartidos"}
                      </span>
                    </li>
                  ))}
                  {me.family.shared_by_primaries.map((f) => (
                    <li key={f.link_id}>
                      <span>Compartido por <strong>{fullName(f.primary_first_name, f.primary_last_name)}</strong>{f.relation_label ? ` (${f.relation_label})` : ""} · {f.primary_public_code}</span>
                      <span className="cell-sub">{f.shared_balances.active_tickets} ticket(s) · {f.shared_balances.rewards_available} premio(s)</span>
                    </li>
                  ))}
                </ul>
              )}
            </Panel>
          </div>
        </div>
      </div>
    </div>
  );
}
