import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { api, errorMessage } from "../api";
import { Badge, EmptyState, ErrorBanner, FormError, FormSuccess, Icon, PageHeader, Panel, Spinner, StatusBadge } from "../components";
import { formatDateTime, formatMoney, fullName } from "../format";
import { useReload } from "../hooks";
import type { ClubMember, ClubMemberDetail, Customer, ModuleProps } from "../types";

export default function Club({ can, notify }: ModuleProps) {
  const canWrite = can("club.write");
  const [query, setQuery] = useState("");
  const [appliedQuery, setAppliedQuery] = useState("");
  const [members, setMembers] = useState<ClubMember[]>([]);
  const [error, setError] = useState("");
  const [version, reload] = useReload();
  const listKey = `${appliedQuery}::${version}`;
  const [loadedListKey, setLoadedListKey] = useState<string | null>(null);
  const loading = loadedListKey !== listKey;

  const [customers, setCustomers] = useState<Customer[]>([]);
  const [showCreate, setShowCreate] = useState(false);
  const [createCustomerId, setCreateCustomerId] = useState("");
  const [createError, setCreateError] = useState("");
  const [createOk, setCreateOk] = useState("");
  const [createSaving, setCreateSaving] = useState(false);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<ClubMemberDetail | null>(null);
  const [detailError, setDetailError] = useState("");
  const [detailVersion, reloadDetail] = useReload();
  const detailKey = selectedId ? `${selectedId}::${detailVersion}` : null;
  const [loadedDetailKey, setLoadedDetailKey] = useState<string | null>(null);
  const detailLoading = detailKey !== null && loadedDetailKey !== detailKey;
  const [actionError, setActionError] = useState("");

  const [ticketNotes, setTicketNotes] = useState("");
  const [ticketBusy, setTicketBusy] = useState(false);
  const [ticketActionId, setTicketActionId] = useState<string | null>(null);

  const [familyCustomerId, setFamilyCustomerId] = useState("");
  const [familyRelation, setFamilyRelation] = useState("");
  const [familyShare, setFamilyShare] = useState(true);
  const [familyAuthorized, setFamilyAuthorized] = useState(false);
  const [familyError, setFamilyError] = useState("");
  const [familySaving, setFamilySaving] = useState(false);

  const [rewardNotes, setRewardNotes] = useState("");
  const [rewardBusyId, setRewardBusyId] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    api<{ members: ClubMember[] }>(`/api/club/members?q=${encodeURIComponent(appliedQuery)}`)
      .then((res) => {
        if (cancelled) return;
        setMembers(res.members);
        setError("");
      })
      .catch((err) => { if (!cancelled) setError(errorMessage(err)); })
      .finally(() => { if (!cancelled) setLoadedListKey(listKey); });
    return () => { cancelled = true; };
  }, [appliedQuery, listKey]);

  useEffect(() => {
    if (!showCreate && !selectedId) return;
    let cancelled = false;
    api<{ customers: Customer[] }>("/api/customers?q=")
      .then((res) => { if (!cancelled) setCustomers(res.customers); })
      .catch(() => undefined);
    return () => { cancelled = true; };
  }, [showCreate, selectedId]);

  useEffect(() => {
    if (!selectedId || !detailKey) return;
    let cancelled = false;
    api<ClubMemberDetail>(`/api/club/members/${selectedId}`)
      .then((res) => {
        if (cancelled) return;
        setDetail(res);
        setDetailError("");
      })
      .catch((err) => { if (!cancelled) setDetailError(errorMessage(err)); })
      .finally(() => { if (!cancelled) setLoadedDetailKey(detailKey); });
    return () => { cancelled = true; };
  }, [selectedId, detailKey]);

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    setCreateSaving(true);
    setCreateError("");
    setCreateOk("");
    try {
      const res = await api<{ member: ClubMember; already_exists?: boolean }>("/api/club/members", {
        method: "POST",
        body: { customer_id: createCustomerId },
      });
      setCreateOk(res.already_exists ? `El cliente ya era miembro: ${res.member.public_code}.` : `Miembro creado: ${res.member.public_code}.`);
      notify(res.already_exists ? "El cliente ya pertenecía al club." : "Miembro del club creado.");
      setCreateCustomerId("");
      setShowCreate(false);
      reload();
      setDetail(null);
      reloadDetail();
      setSelectedId(res.member.id);
    } catch (err) {
      setCreateError(errorMessage(err));
    } finally {
      setCreateSaving(false);
    }
  }

  async function handleEarnTicket(e: FormEvent) {
    e.preventDefault();
    if (!selectedId) return;
    setTicketBusy(true);
    setActionError("");
    try {
      await api(`/api/club/members/${selectedId}/tickets`, {
        method: "POST",
        body: { action: "earn", notes: ticketNotes.trim() || undefined },
      });
      setTicketNotes("");
      notify("Ticket manual registrado; vigencia recalculada.");
      reloadDetail();
      reload();
    } catch (err) {
      setActionError(errorMessage(err));
    } finally {
      setTicketBusy(false);
    }
  }

  async function handleTicketAction(ticketId: string, action: "redeem" | "void" | "expire") {
    if (!selectedId) return;
    setTicketActionId(ticketId);
    setActionError("");
    try {
      await api(`/api/club/members/${selectedId}/tickets`, {
        method: "POST",
        body: { action, ticket_id: ticketId, notes: "Gestión desde panel" },
      });
      notify("Ticket actualizado.");
      reloadDetail();
      reload();
    } catch (err) {
      setActionError(errorMessage(err));
    } finally {
      setTicketActionId(null);
    }
  }

  async function handleRedeemReward(rewardId: string) {
    if (!selectedId) return;
    setRewardBusyId(rewardId);
    setActionError("");
    try {
      await api(`/api/club/members/${selectedId}/rewards/${rewardId}/redeem`, {
        method: "POST",
        body: { notes: rewardNotes.trim() || undefined },
      });
      setRewardNotes("");
      notify("Premio marcado como entregado.");
      reloadDetail();
    } catch (err) {
      setActionError(errorMessage(err));
    } finally {
      setRewardBusyId(null);
    }
  }

  async function handleAddFamily(e: FormEvent) {
    e.preventDefault();
    if (!selectedId) return;
    setFamilySaving(true);
    setFamilyError("");
    try {
      await api(`/api/club/members/${selectedId}/family`, {
        method: "POST",
        body: {
          related_customer_id: familyCustomerId,
          relation_label: familyRelation.trim() || null,
          share_balance: familyShare,
          share_authorized_by_member: familyAuthorized,
        },
      });
      setFamilyCustomerId("");
      setFamilyRelation("");
      setFamilyShare(true);
      setFamilyAuthorized(false);
      notify("Vínculo familiar guardado.");
      reloadDetail();
    } catch (err) {
      setFamilyError(errorMessage(err));
    } finally {
      setFamilySaving(false);
    }
  }

  // ---------- Detail ----------
  if (selectedId) {
    const member = detail?.member ?? null;
    return (
      <div className="module">
        <PageHeader
          eyebrow="MIO MIO CLUB"
          title={member ? `${member.public_code} · ${fullName(member.customer_first_name, member.customer_last_name)}` : "Miembro del club"}
          lead={member ? `CI ${member.customer_ci ?? "—"} · Tel. ${member.customer_phone ?? "—"} · Miembro desde ${formatDateTime(member.joined_at)}` : undefined}
          actions={<button type="button" className="btn btn--ghost" onClick={() => { setSelectedId(null); setDetail(null); setActionError(""); setFamilyError(""); }}><Icon name="back" size={16} /> Volver a miembros</button>}
        />
        <ErrorBanner message={detailError || actionError} />
        {detailLoading && !detail && <Spinner />}
        {detail && member && (
          <>
            <div className="stats-grid stats-grid--four">
              <article className="card stat-card">
                <div className="stat-card__top"><span className="stat-card__label">Tickets activos</span></div>
                <p className="stat-card__value">{member.active_tickets ?? 0}</p>
                <p className="stat-card__meta">La vigencia se extiende a 1, 2 o 3 meses según tickets activos (1, 2 o 3+).</p>
              </article>
              <article className="card stat-card">
                <div className="stat-card__top"><span className="stat-card__label">Premios disponibles</span></div>
                <p className="stat-card__value">{member.rewards_available ?? detail.rewards.length}</p>
                <p className="stat-card__meta">Se generan al acumular Bs 300 o 10 prendas en una compra pagada.</p>
              </article>
              <article className="card stat-card">
                <div className="stat-card__top"><span className="stat-card__label">Estado</span><StatusBadge status={member.status} /></div>
                <p className="stat-card__value">Club</p>
                <p className="stat-card__meta">Código público: {member.public_code}</p>
              </article>
            </div>

            <Panel title="Tickets" eyebrow="Sellos">
                  {detail.tickets.length === 0 ? (
                    <EmptyState title="Sin tickets" text="Los tickets se generan al pagar una orden o por ajuste manual auditado." />
                  ) : (
                    <div className="table-wrap table-wrap--flush">
                      <table className="table">
                        <thead><tr><th>Ganado</th><th>Vence</th><th>Origen</th><th>Estado</th><th>Notas</th><th></th></tr></thead>
                        <tbody>
                          {detail.tickets.map((t) => (
                            <tr key={t.id}>
                              <td>{formatDateTime(t.earned_at)}</td>
                              <td>{formatDateTime(t.expires_at)}</td>
                              <td>{t.source}</td>
                              <td><StatusBadge status={t.status} /></td>
                              <td>{t.notes || "—"}</td>
                              <td className="cell-actions">
                                {canWrite && t.status === "active" && (
                                  <div className="action-row">
                                    <button type="button" className="btn btn--small btn--primary" disabled={ticketActionId === t.id} onClick={() => handleTicketAction(t.id, "redeem")}>Canjear</button>
                                    <button type="button" className="btn btn--small btn--ghost" disabled={ticketActionId === t.id} onClick={() => handleTicketAction(t.id, "void")}>Anular</button>
                                  </div>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                  {canWrite && (
                    <form className="form form--boxed" onSubmit={handleEarnTicket}>
                      <p className="form__title">Registrar ticket manual</p>
                      <div className="form-grid">
                        <label className="field">
                          <span className="field__label">Nota / motivo</span>
                          <input className="input" value={ticketNotes} onChange={(e) => setTicketNotes(e.target.value)} placeholder="Ej: compensación por demora" />
                        </label>
                      </div>
                      <div className="form-actions">
                        <button type="submit" className="btn btn--primary" disabled={ticketBusy}>{ticketBusy ? "Registrando..." : "Sumar ticket"}</button>
                      </div>
                    </form>
                  )}
                </Panel>

                <div className="content-grid">
                  <div className="stack">
                      <Panel title="Premios" eyebrow="Recompensas">
                  {detail.rewards.length === 0 ? (
                    <EmptyState title="Sin premios generados" />
                  ) : (
                    <>
                      {canWrite && (
                        <label className="field">
                          <span className="field__label">Nota de entrega (se agrega al registro)</span>
                          <input className="input" value={rewardNotes} onChange={(e) => setRewardNotes(e.target.value)} placeholder="Ej: entregado en tienda" />
                        </label>
                      )}
                      <ul className="module-list">
                        {detail.rewards.map((r) => (
                          <li key={r.id} className="module-list__item">
                            <div className="module-list__button module-list__button--static">
                              <span className="module-list__content">
                                <span className="module-list__name">{r.reward_type} · {formatMoney(r.value_bob)}</span>
                                <span className="module-list__desc">{r.description}</span>
                                <span className="cell-sub">Generado: {formatDateTime(r.created_at)}</span>
                              </span>
                              {canWrite && !r.description.includes("[entregado:") && (
                                <button type="button" className="btn btn--small btn--primary" disabled={rewardBusyId === r.id} onClick={() => handleRedeemReward(r.id)}>
                                  {rewardBusyId === r.id ? "..." : "Marcar entregado"}
                                </button>
                              )}
                            </div>
                          </li>
                        ))}
                      </ul>
                    </>
                  )}
                </Panel>
              </div>

              <div className="stack">
                <Panel title="Vínculos familiares" eyebrow="Familia" subtitle="Solo se comparten saldos (tickets y premios) con autorización del miembro; nunca el historial de compras.">
                  {detail.family.length === 0 ? (
                    <EmptyState title="Sin vínculos familiares" />
                  ) : (
                    <div className="table-wrap table-wrap--flush">
                      <table className="table">
                        <thead><tr><th>Familiar</th><th>Relación</th><th>Comparte saldo</th><th>Autorizado</th><th>Saldos compartidos</th></tr></thead>
                        <tbody>
                          {detail.family.map((f) => (
                            <tr key={f.id}>
                              <td>
                                <span className="cell-strong">{fullName(f.related_first_name, f.related_last_name)}</span>
                                <span className="cell-sub">CI {f.related_ci ?? "—"}{f.related_public_code ? ` · ${f.related_public_code}` : ""}</span>
                              </td>
                              <td>{f.relation_label || "—"}</td>
                              <td><Badge tone={f.share_balance ? "success" : "neutral"}>{f.share_balance ? "Sí" : "No"}</Badge></td>
                              <td><Badge tone={f.share_authorized_by_member ? "success" : "warning"}>{f.share_authorized_by_member ? "Sí" : "Pendiente"}</Badge></td>
                              <td>
                                {f.shared_balances
                                  ? `${f.shared_balances.active_tickets} ticket(s) · ${f.shared_balances.rewards_available} premio(s)`
                                  : "—"}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                  {canWrite && (
                    <form className="form form--boxed" onSubmit={handleAddFamily}>
                      <p className="form__title">Agregar vínculo familiar</p>
                      <div className="form-grid">
                        <label className="field">
                          <span className="field__label">Cliente relacionado *</span>
                          <select className="select" value={familyCustomerId} onChange={(e) => setFamilyCustomerId(e.target.value)} required>
                            <option value="">Selecciona un cliente</option>
                            {customers.map((c) => <option key={c.id} value={c.id}>{c.ci} — {c.first_name} {c.last_name}</option>)}
                          </select>
                        </label>
                        <label className="field">
                          <span className="field__label">Relación</span>
                          <input className="input" value={familyRelation} onChange={(e) => setFamilyRelation(e.target.value)} placeholder="Madre, hijo, pareja..." />
                        </label>
                      </div>
                      <div className="checkbox-row">
                        <label className="checkbox-field"><input type="checkbox" checked={familyShare} onChange={(e) => setFamilyShare(e.target.checked)} /><span>Compartir saldo</span></label>
                        <label className="checkbox-field"><input type="checkbox" checked={familyAuthorized} onChange={(e) => setFamilyAuthorized(e.target.checked)} /><span>Autorizado por el miembro</span></label>
                      </div>
                      <FormError message={familyError} />
                      <div className="form-actions">
                        <button type="submit" className="btn btn--primary" disabled={familySaving}>{familySaving ? "Guardando..." : "Guardar vínculo"}</button>
                      </div>
                    </form>
                  )}
                </Panel>
              </div>
            </div>
          </>
        )}
      </div>
    );
  }

  // ---------- List ----------
  return (
    <div className="module">
      <PageHeader
        eyebrow="MIO MIO CLUB"
        title="Miembros, tickets y premios"
        lead="Afiliación automática al pagar una orden. Tickets con vigencia de 1, 2 o 3 meses según tickets activos; premios desde Bs 300 o 10 prendas."
        actions={canWrite && (
          <button type="button" className="btn btn--primary" onClick={() => { setShowCreate((v) => !v); setCreateError(""); setCreateOk(""); }}>
            <Icon name="plus" size={16} /> {showCreate ? "Cerrar formulario" : "Afiliar cliente"}
          </button>
        )}
      />
      <FormSuccess message={createOk} />

      {showCreate && canWrite && (
        <Panel title="Afiliar cliente al club" eyebrow="Alta manual">
          <form className="form" onSubmit={handleCreate}>
            <div className="form-grid">
              <label className="field">
                <span className="field__label">Cliente *</span>
                <select className="select" value={createCustomerId} onChange={(e) => setCreateCustomerId(e.target.value)} required>
                  <option value="">Selecciona un cliente</option>
                  {customers.map((c) => <option key={c.id} value={c.id}>{c.ci} — {c.first_name} {c.last_name}</option>)}
                </select>
              </label>
            </div>
            <FormError message={createError} />
            <div className="form-actions">
              <button type="submit" className="btn btn--primary" disabled={createSaving}>{createSaving ? "Creando..." : "Crear miembro"}</button>
              <button type="button" className="btn btn--ghost" onClick={() => setShowCreate(false)}>Cancelar</button>
            </div>
          </form>
        </Panel>
      )}

      <Panel
        title="Miembros"
        eyebrow="Directorio"
        actions={
          <form className="search-form" onSubmit={(e) => { e.preventDefault(); setAppliedQuery(query.trim()); }}>
            <label className="sr-only" htmlFor="club-search">Buscar miembro</label>
            <input id="club-search" className="input" placeholder="Código MIO-, CI, nombre o teléfono" value={query} onChange={(e) => setQuery(e.target.value)} />
            <button type="submit" className="btn btn--ghost"><Icon name="search" size={16} /> Buscar</button>
          </form>
        }
      >
        <ErrorBanner message={error} />
        {loading ? (
          <Spinner label="Cargando miembros..." />
        ) : members.length === 0 ? (
          <EmptyState title="Sin miembros" text="Afiliá un cliente o completá una venta pagada para crear la afiliación automática." />
        ) : (
          <div className="table-wrap table-wrap--flush">
            <table className="table">
              <thead>
                <tr><th>Código</th><th>Cliente</th><th>Teléfono</th><th>Tickets activos</th><th>Premios</th><th>Estado</th><th>Miembro desde</th><th></th></tr>
              </thead>
              <tbody>
                {members.map((m) => (
                  <tr key={m.id}>
                    <td className="mono cell-strong">{m.public_code}</td>
                    <td>{fullName(m.customer_first_name, m.customer_last_name)}<span className="cell-sub">CI {m.customer_ci ?? "—"}</span></td>
                    <td>{m.customer_phone || "—"}</td>
                    <td><Badge tone={(m.active_tickets ?? 0) > 0 ? "success" : "neutral"}>{m.active_tickets ?? 0}</Badge></td>
                    <td>{m.rewards_available ?? 0}</td>
                    <td><StatusBadge status={m.status} /></td>
                    <td>{formatDateTime(m.joined_at)}</td>
                    <td className="cell-actions">
                      <button type="button" className="btn btn--small btn--ghost" onClick={() => { setDetail(null); reloadDetail(); setSelectedId(m.id); setDetailError(""); setActionError(""); setFamilyError(""); }}>Ver ficha</button>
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
