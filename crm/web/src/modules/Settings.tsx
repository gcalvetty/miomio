import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { api, errorMessage } from "../api";
import { Badge, EmptyState, ErrorBanner, FormError, FormSuccess, Icon, PageHeader, Panel, Spinner, StatusBadge } from "../components";
import { formatDateTime, fullName } from "../format";
import { useReload } from "../hooks";
import type { AppUser, AuditLog, ModuleProps, Role } from "../types";

type Tab = "business" | "users" | "audit";

const SETTING_FIELDS: { key: string; label: string; hint: string; type: "text" | "number"; placeholder: string }[] = [
  { key: "business.name", label: "Nombre del negocio", hint: "Se muestra en comprobantes y comunicaciones internas.", type: "text", placeholder: "MÍO MÍO" },
  { key: "business.address", label: "Dirección", hint: "Dirección comercial de la tienda.", type: "text", placeholder: "Dirección de la tienda" },
  { key: "business.phone", label: "Teléfono del negocio", hint: "Teléfono público de atención.", type: "text", placeholder: "Ej: 70000000" },
  { key: "sales.selection_hold_minutes", label: "Minutos de selección sin pago", hint: "Valor aprobado: 15 minutos.", type: "number", placeholder: "15" },
  { key: "sales.reservation_deposit_percent", label: "% de anticipo de reserva", hint: "Valor aprobado: 60%.", type: "number", placeholder: "60" },
  { key: "sales.reservation_hold_hours", label: "Horas de vigencia de reserva", hint: "Valor aprobado: 24 horas.", type: "number", placeholder: "24" },
  { key: "cash.auto_close_hour", label: "Hora de cierre de caja", hint: "Hora local de Bolivia (1–23) del cierre automático diario. Valor aprobado: 22.", type: "number", placeholder: "22" },
];

const ROLE_TONE: Record<string, "accent" | "info" | "neutral" | "warning"> = {
  owner: "accent",
  superadmin: "info",
  admin_general: "neutral",
  sales_staff: "warning",
};

export default function Settings({ can, notify }: ModuleProps) {
  const canSettings = can("settings.manage");
  const canUsers = can("users.manage");
  const canAudit = can("audit.read");

  const [tab, setTab] = useState<Tab>(canSettings ? "business" : canUsers ? "users" : "audit");

  // Business settings
  const [settings, setSettings] = useState<Record<string, unknown>>({});
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [settingsError, setSettingsError] = useState("");
  const [settingsSaving, setSettingsSaving] = useState(false);
  const [settingsOk, setSettingsOk] = useState("");
  const [version, reload] = useReload();
  const settingsKey = `settings::${version}`;
  const [loadedSettingsKey, setLoadedSettingsKey] = useState<string | null>(null);
  const settingsLoading = canSettings && loadedSettingsKey !== settingsKey;

  // Users
  const [users, setUsers] = useState<AppUser[]>([]);
  const [roles, setRoles] = useState<Role[]>([]);
  const [usersError, setUsersError] = useState("");
  const usersKey = tab === "users" && canUsers ? `users::${version}` : null;
  const [loadedUsersKey, setLoadedUsersKey] = useState<string | null>(null);
  const usersLoading = usersKey !== null && loadedUsersKey !== usersKey;
  const [showCreateUser, setShowCreateUser] = useState(false);
  const [userForm, setUserForm] = useState({ first_name: "", last_name: "", phone: "", email: "", password: "", role_code: "sales_staff", status: "active" });
  const [userCreateError, setUserCreateError] = useState("");
  const [userCreateSaving, setUserCreateSaving] = useState(false);
  const [editUserId, setEditUserId] = useState<string | null>(null);
  const [editUser, setEditUser] = useState({ first_name: "", last_name: "", phone: "", email: "", role_code: "", status: "active", password: "" });
  const [userEditError, setUserEditError] = useState("");
  const [userEditSaving, setUserEditSaving] = useState(false);

  // Audit
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [auditError, setAuditError] = useState("");
  const [auditEntity, setAuditEntity] = useState("");
  const [auditLimit, setAuditLimit] = useState("100");
  const [auditVersion, reloadAudit] = useReload();
  const auditKey = tab === "audit" && canAudit ? `${auditEntity}::${auditLimit}::${auditVersion}` : null;
  const [loadedAuditKey, setLoadedAuditKey] = useState<string | null>(null);
  const auditLoading = auditKey !== null && loadedAuditKey !== auditKey;

  useEffect(() => {
    let cancelled = false;
    if (!canSettings) return;
    api<{ settings: Record<string, unknown> }>("/api/settings")
      .then((res) => {
        if (cancelled) return;
        setSettings(res.settings);
        const next: Record<string, string> = {};
        for (const f of SETTING_FIELDS) {
          const v = res.settings[f.key];
          next[f.key] = v === undefined || v === null ? "" : String(v);
        }
        setDraft(next);
        setSettingsError("");
      })
      .catch((err) => { if (!cancelled) setSettingsError(errorMessage(err)); })
      .finally(() => { if (!cancelled) setLoadedSettingsKey(settingsKey); });
    return () => { cancelled = true; };
  }, [settingsKey, canSettings]);

  useEffect(() => {
    if (tab !== "users" || !canUsers) return;
    let cancelled = false;
    Promise.all([
      api<{ users: AppUser[] }>("/api/users"),
      api<{ roles: Role[] }>("/api/users/roles"),
    ])
      .then(([u, r]) => {
        if (cancelled) return;
        setUsers(u.users);
        setRoles(r.roles);
        setUsersError("");
      })
      .catch((err) => { if (!cancelled) setUsersError(errorMessage(err)); })
      .finally(() => { if (!cancelled && usersKey) setLoadedUsersKey(usersKey); });
    return () => { cancelled = true; };
  }, [tab, canUsers, version, usersKey]);

  useEffect(() => {
    if (tab !== "audit" || !canAudit) return;
    let cancelled = false;
    const params = new URLSearchParams({ limit: auditLimit });
    if (auditEntity.trim()) params.set("entity_type", auditEntity.trim());
    api<{ logs: AuditLog[] }>(`/api/audit?${params.toString()}`)
      .then((res) => {
        if (cancelled) return;
        setLogs(res.logs);
        setAuditError("");
      })
      .catch((err) => { if (!cancelled) setAuditError(errorMessage(err)); })
      .finally(() => { if (!cancelled && auditKey) setLoadedAuditKey(auditKey); });
    return () => { cancelled = true; };
  }, [tab, canAudit, auditEntity, auditLimit, auditVersion, auditKey]);

  async function handleSaveSettings(e: FormEvent) {
    e.preventDefault();
    setSettingsSaving(true);
    setSettingsError("");
    setSettingsOk("");
    try {
      for (const f of SETTING_FIELDS) {
        const raw = (draft[f.key] ?? "").trim();
        if (f.type === "number" && raw === "") continue;
        const value = f.type === "number" ? Number(raw) : raw;
        await api(`/api/settings/${encodeURIComponent(f.key)}`, { method: "PUT", body: { value } });
      }
      setSettingsOk("Configuración guardada.");
      notify("Configuración del negocio actualizada.");
      reload();
    } catch (err) {
      setSettingsError(errorMessage(err));
    } finally {
      setSettingsSaving(false);
    }
  }

  async function handleCreateUser(e: FormEvent) {
    e.preventDefault();
    setUserCreateSaving(true);
    setUserCreateError("");
    try {
      await api("/api/users", {
        method: "POST",
        body: {
          first_name: userForm.first_name,
          last_name: userForm.last_name,
          phone: userForm.phone,
          email: userForm.email.trim() || undefined,
          password: userForm.password,
          role_code: userForm.role_code,
          status: userForm.status,
        },
      });
      setUserForm({ first_name: "", last_name: "", phone: "", email: "", password: "", role_code: "sales_staff", status: "active" });
      setShowCreateUser(false);
      notify("Usuario creado. Debe cambiar su contraseña en el primer ingreso.");
      reload();
    } catch (err) {
      setUserCreateError(errorMessage(err));
    } finally {
      setUserCreateSaving(false);
    }
  }

  function startEditUser(u: AppUser) {
    setEditUserId(u.id);
    setEditUser({
      first_name: u.first_name,
      last_name: u.last_name,
      phone: u.phone,
      email: u.email ?? "",
      role_code: u.role_code ?? "",
      status: u.status,
      password: "",
    });
    setUserEditError("");
  }

  async function handleEditUser(e: FormEvent) {
    e.preventDefault();
    if (!editUserId) return;
    setUserEditSaving(true);
    setUserEditError("");
    try {
      const payload: Record<string, unknown> = {
        first_name: editUser.first_name,
        last_name: editUser.last_name,
        phone: editUser.phone,
        email: editUser.email.trim() || null,
        role_code: editUser.role_code,
        status: editUser.status,
      };
      if (editUser.password.trim()) payload.password = editUser.password;
      await api(`/api/users/${editUserId}`, { method: "PATCH", body: payload });
      setEditUserId(null);
      notify("Usuario actualizado.");
      reload();
    } catch (err) {
      setUserEditError(errorMessage(err));
    } finally {
      setUserEditSaving(false);
    }
  }

  async function handleStatusChange(u: AppUser, status: string) {
    setUsersError("");
    try {
      await api(`/api/users/${u.id}`, { method: "PATCH", body: { status } });
      notify("Estado del usuario actualizado.");
      reload();
    } catch (err) {
      setUsersError(errorMessage(err));
    }
  }

  const tabs: { id: Tab; label: string; show: boolean }[] = [
    { id: "business", label: "Negocio", show: canSettings },
    { id: "users", label: "Usuarios y roles", show: canUsers },
    { id: "audit", label: "Auditoría", show: canAudit },
  ];

  return (
    <div className="module">
      <PageHeader
        eyebrow="Configuración"
        title="Sistema"
        lead="Parámetros del negocio, usuarios y auditoría. El acceso se controla por rol y permisos en el servidor."
      />

      <div className="tab-bar" role="tablist" aria-label="Secciones de configuración">
        {tabs.filter((t) => t.show).map((t) => (
          <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} className={`tab ${tab === t.id ? "tab--active" : ""}`} onClick={() => setTab(t.id)}>
            {t.label}
          </button>
        ))}
      </div>

      {tab === "business" && canSettings && (
        <Panel title="Datos del negocio y parámetros" eyebrow="Configuración" subtitle="Los valores se guardan en app_settings y requieren permiso settings.manage. Las reglas operativas del backend mantienen sus propios topes aprobados.">
          <ErrorBanner message={settingsError} />
          <FormSuccess message={settingsOk} />
          {settingsLoading ? (
            <Spinner />
          ) : (
            <form className="form" onSubmit={handleSaveSettings}>
              <div className="form-grid">
                {SETTING_FIELDS.map((f) => (
                  <label key={f.key} className="field">
                    <span className="field__label">{f.label}</span>
                    <input
                      className="input"
                      type={f.type}
                      min={f.type === "number" ? 0 : undefined}
                      value={draft[f.key] ?? ""}
                      onChange={(e) => setDraft({ ...draft, [f.key]: e.target.value })}
                      placeholder={settings[f.key] !== undefined && settings[f.key] !== null ? String(settings[f.key]) : f.placeholder}
                    />
                    <span className="field__hint">{f.hint}</span>
                  </label>
                ))}
              </div>
              <div className="form-actions">
                <button type="submit" className="btn btn--primary" disabled={settingsSaving}>{settingsSaving ? "Guardando..." : "Guardar configuración"}</button>
              </div>
            </form>
          )}
          <p className="setting-note">
            Nota: los parámetros de negocio son informativos/configurables; las reglas críticas (15 minutos, 60% / 24 horas, cupones, club y arqueo) están implementadas en el backend y no se relajan desde la interfaz. La integración con proveedor OTP permanece pendiente para producción; el cierre automático de caja usa la hora local de Bolivia (UTC-4) y se ejecuta mediante el cron del Worker y al consultar caja.
          </p>
        </Panel>
      )}

      {tab === "users" && canUsers && (
        <div className="stack">
          <Panel
            title="Usuarios"
            eyebrow="Cuentas individuales"
            subtitle="Cada usuario tiene rol y permisos propios. Bloqueo temporal tras 5 intentos fallidos (15 minutos)."
            actions={
              <button type="button" className="btn btn--primary" onClick={() => { setShowCreateUser((v) => !v); setUserCreateError(""); }}>
                <Icon name="plus" size={16} /> {showCreateUser ? "Cerrar formulario" : "Nuevo usuario"}
              </button>
            }
          >
            <ErrorBanner message={usersError} />
            {showCreateUser && (
              <form className="form form--boxed" onSubmit={handleCreateUser}>
                <p className="form__title">Crear usuario</p>
                <div className="form-grid form-grid--3">
                  <label className="field"><span className="field__label">Nombres *</span><input className="input" value={userForm.first_name} onChange={(e) => setUserForm({ ...userForm, first_name: e.target.value })} required /></label>
                  <label className="field"><span className="field__label">Apellidos *</span><input className="input" value={userForm.last_name} onChange={(e) => setUserForm({ ...userForm, last_name: e.target.value })} required /></label>
                  <label className="field"><span className="field__label">Teléfono *</span><input className="input" value={userForm.phone} onChange={(e) => setUserForm({ ...userForm, phone: e.target.value })} required /></label>
                  <label className="field"><span className="field__label">Email</span><input className="input" type="email" value={userForm.email} onChange={(e) => setUserForm({ ...userForm, email: e.target.value })} /></label>
                  <label className="field"><span className="field__label">Contraseña inicial *</span><input className="input" type="password" minLength={8} value={userForm.password} onChange={(e) => setUserForm({ ...userForm, password: e.target.value })} required /></label>
                  <label className="field">
                    <span className="field__label">Rol *</span>
                    <select className="select" value={userForm.role_code} onChange={(e) => setUserForm({ ...userForm, role_code: e.target.value })}>
                      {roles.map((r) => <option key={r.id} value={r.code}>{r.name} ({r.code})</option>)}
                    </select>
                  </label>
                </div>
                <FormError message={userCreateError} />
                <div className="form-actions">
                  <button type="submit" className="btn btn--primary" disabled={userCreateSaving}>{userCreateSaving ? "Creando..." : "Crear usuario"}</button>
                  <button type="button" className="btn btn--ghost" onClick={() => setShowCreateUser(false)}>Cancelar</button>
                </div>
              </form>
            )}

            {usersLoading ? (
              <Spinner label="Cargando usuarios..." />
            ) : users.length === 0 ? (
              <EmptyState title="Sin usuarios" />
            ) : (
              <div className="table-wrap table-wrap--flush">
                <table className="table">
                  <thead>
                    <tr><th>Usuario</th><th>Teléfono</th><th>Email</th><th>Rol</th><th>Estado</th><th>Último ingreso</th><th></th></tr>
                  </thead>
                  <tbody>
                    {users.map((u) => (
                      <tr key={u.id}>
                        <td><span className="cell-strong">{fullName(u.first_name, u.last_name)}</span>{u.must_change_password ? <span className="cell-sub">Debe cambiar contraseña</span> : null}</td>
                        <td>{u.phone}</td>
                        <td>{u.email || "—"}</td>
                        <td><Badge tone={ROLE_TONE[u.role_code ?? ""] ?? "neutral"}>{u.role_name || u.role_code || "—"}</Badge></td>
                        <td><StatusBadge status={u.status} /></td>
                        <td>{formatDateTime(u.last_login_at)}</td>
                        <td className="cell-actions">
                          <div className="action-row">
                            <button type="button" className="btn btn--small btn--ghost" onClick={() => startEditUser(u)}>Editar</button>
                            {u.status === "active" ? (
                              <button type="button" className="btn btn--small btn--ghost" onClick={() => handleStatusChange(u, "inactive")}>Desactivar</button>
                            ) : (
                              <button type="button" className="btn btn--small btn--ghost" onClick={() => handleStatusChange(u, "active")}>Activar</button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Panel>

          {editUserId && (
            <Panel title="Editar usuario" eyebrow="Cuenta" subtitle="Cambiar contraseña revoca las sesiones activas del usuario.">
              <form className="form" onSubmit={handleEditUser}>
                <div className="form-grid form-grid--3">
                  <label className="field"><span className="field__label">Nombres *</span><input className="input" value={editUser.first_name} onChange={(e) => setEditUser({ ...editUser, first_name: e.target.value })} required /></label>
                  <label className="field"><span className="field__label">Apellidos *</span><input className="input" value={editUser.last_name} onChange={(e) => setEditUser({ ...editUser, last_name: e.target.value })} required /></label>
                  <label className="field"><span className="field__label">Teléfono *</span><input className="input" value={editUser.phone} onChange={(e) => setEditUser({ ...editUser, phone: e.target.value })} required /></label>
                  <label className="field"><span className="field__label">Email</span><input className="input" type="email" value={editUser.email} onChange={(e) => setEditUser({ ...editUser, email: e.target.value })} /></label>
                  <label className="field">
                    <span className="field__label">Rol</span>
                    <select className="select" value={editUser.role_code} onChange={(e) => setEditUser({ ...editUser, role_code: e.target.value })}>
                      {roles.map((r) => <option key={r.id} value={r.code}>{r.name} ({r.code})</option>)}
                    </select>
                  </label>
                  <label className="field">
                    <span className="field__label">Estado</span>
                    <select className="select" value={editUser.status} onChange={(e) => setEditUser({ ...editUser, status: e.target.value })}>
                      <option value="active">Activo</option>
                      <option value="inactive">Inactivo</option>
                      <option value="blocked">Bloqueado</option>
                    </select>
                  </label>
                  <label className="field"><span className="field__label">Nueva contraseña (opcional)</span><input className="input" type="password" minLength={8} value={editUser.password} onChange={(e) => setEditUser({ ...editUser, password: e.target.value })} placeholder="Dejar vacío para conservar" /></label>
                </div>
                <FormError message={userEditError} />
                <div className="form-actions">
                  <button type="submit" className="btn btn--primary" disabled={userEditSaving}>{userEditSaving ? "Guardando..." : "Guardar usuario"}</button>
                  <button type="button" className="btn btn--ghost" onClick={() => setEditUserId(null)}>Cancelar</button>
                </div>
              </form>
            </Panel>
          )}

          <Panel title="Roles y permisos" eyebrow="Referencia" subtitle="Matriz aplicada en el backend; los permisos se validan por acción y objeto.">
            <div className="table-wrap table-wrap--flush">
              <table className="table">
                <thead><tr><th>Código</th><th>Nombre</th><th>Descripción</th></tr></thead>
                <tbody>
                  {roles.map((r) => (
                    <tr key={r.id}>
                      <td className="mono">{r.code}</td>
                      <td>{r.name}</td>
                      <td>{r.description || "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Panel>
        </div>
      )}

      {tab === "audit" && canAudit && (
        <Panel
          title="Registro de auditoría"
          eyebrow="Trazabilidad"
          subtitle="Operaciones sensibles auditadas: accesos, ventas, pagos, caja, club, usuarios y configuración."
          actions={
            <form className="search-form" onSubmit={(e) => { e.preventDefault(); reloadAudit(); }}>
              <label className="sr-only" htmlFor="audit-entity">Entidad</label>
              <input id="audit-entity" className="input" placeholder="Entidad: orders, users..." value={auditEntity} onChange={(e) => setAuditEntity(e.target.value)} />
              <label className="sr-only" htmlFor="audit-limit">Límite</label>
              <select id="audit-limit" className="select" value={auditLimit} onChange={(e) => setAuditLimit(e.target.value)}>
                <option value="50">50</option>
                <option value="100">100</option>
                <option value="200">200</option>
                <option value="500">500</option>
              </select>
              <button type="submit" className="btn btn--ghost"><Icon name="search" size={16} /> Consultar</button>
            </form>
          }
        >
          <ErrorBanner message={auditError} />
          {auditLoading ? (
            <Spinner label="Cargando auditoría..." />
          ) : logs.length === 0 ? (
            <EmptyState title="Sin registros" text="No hay eventos de auditoría para el filtro actual." />
          ) : (
            <div className="table-wrap table-wrap--flush">
              <table className="table">
                <thead>
                  <tr><th>Fecha</th><th>Actor</th><th>Acción</th><th>Entidad</th><th>ID</th><th>Detalle</th></tr>
                </thead>
                <tbody>
                  {logs.map((l) => (
                    <tr key={l.id}>
                      <td>{formatDateTime(l.created_at)}</td>
                      <td>{l.actor_name || "Sistema"}</td>
                      <td className="mono">{l.action}</td>
                      <td>{l.entity_type}</td>
                      <td className="mono small-text">{l.entity_id}</td>
                      <td className="small-text">
                        {l.after_json || l.metadata_json || l.before_json || "—"}
                      </td>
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
