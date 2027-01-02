import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import "./App.css";
import "./modules.css";
import { api, errorMessage } from "./api";
import { ErrorBanner, FormSuccess, Icon, Spinner, Toast } from "./components";
import { formatDateTime } from "./format";
import type { AdminSession, AuthSession, HealthInfo, LoginResponse, MfaSetupResponse, RecoveryCodesResponse } from "./types";
import type { Tone } from "./format";
import Dashboard from "./modules/Dashboard";
import Customers from "./modules/Customers";
import Catalog from "./modules/Catalog";
import Approvals from "./modules/Approvals";
import Sales from "./modules/Sales";
import Cash from "./modules/Cash";
import Reports from "./modules/Reports";
import Club from "./modules/Club";
import Notifications from "./modules/Notifications";
import Settings from "./modules/Settings";
import Portal from "./modules/Portal";

type ModuleId = "dashboard" | "customers" | "catalog" | "approvals" | "sales" | "cash" | "reports" | "club" | "notifications" | "settings";
type ThemeMode = "light" | "dark" | "system";
type ResolvedTheme = "light" | "dark";
type ToastState = { id: number; message: string; tone: Tone };

const THEME_KEY = "mio-mio-crm-theme";

const NAV_ITEMS: { id: ModuleId; label: string; icon: string; permission?: string }[] = [
  { id: "dashboard", label: "Inicio", icon: "home" },
  { id: "customers", label: "Clientes", icon: "customers", permission: "customers.read" },
  { id: "catalog", label: "Catálogo", icon: "catalog", permission: "products.read" },
  { id: "approvals", label: "Aprobaciones", icon: "check", permission: "products.read" },
  { id: "sales", label: "Ventas", icon: "orders", permission: "sales.read" },
  { id: "cash", label: "Caja", icon: "cash", permission: "cash.read" },
  { id: "reports", label: "Reportes", icon: "reports", permission: "reports.read" },
  { id: "club", label: "MIO MIO CLUB", icon: "club", permission: "club.read" },
  { id: "notifications", label: "Notificaciones", icon: "notifications", permission: "notifications.read" },
  { id: "settings", label: "Configuración", icon: "settings", permission: "settings.manage|users.manage|audit.read" },
];

const THEME_OPTIONS: { value: ThemeMode; label: string; icon: string }[] = [
  { value: "light", label: "Claro", icon: "sun" },
  { value: "dark", label: "Oscuro", icon: "moon" },
  { value: "system", label: "Automático", icon: "monitor" },
];

function getStoredTheme(): ThemeMode {
  if (typeof window === "undefined") return "system";
  try {
    const v = window.localStorage.getItem(THEME_KEY);
    if (v === "light" || v === "dark" || v === "system") return v;
  } catch {
    /* ignore */
  }
  return "system";
}

function getSystemTheme(): ResolvedTheme {
  if (typeof window === "undefined") return "light";
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

function applyTheme(mode: ThemeMode, resolved: ResolvedTheme) {
  const root = document.documentElement;
  root.dataset.theme = mode;
  root.dataset.themeResolved = resolved;
  root.style.colorScheme = resolved;
}

function ThemeSelector({
  value,
  onChange,
}: {
  value: ThemeMode;
  onChange: (mode: ThemeMode) => void;
}) {
  return (
    <div className="theme-selector theme-selector--compact">
      <div className="theme-segmented" role="radiogroup" aria-label="Tema de apariencia">
        {THEME_OPTIONS.map((opt) => {
          const selected = value === opt.value;
          return (
            <label key={opt.value} className={`theme-option ${selected ? "theme-option--active" : ""}`}>
              <input
                className="theme-option__input"
                type="radio"
                name="theme-mode"
                value={opt.value}
                checked={selected}
                onChange={() => onChange(opt.value)}
              />
              <span className="theme-option__icon" aria-hidden="true"><Icon name={opt.icon} size={16} /></span>
              <span className="theme-option__label">{opt.label}</span>
            </label>
          );
        })}
      </div>
    </div>
  );
}

type AuthMode = "login" | "bootstrap" | "mfa" | "recover-password" | "recover-mfa";

function AuthScreen({
  bootstrapped,
  onAuthenticated,
  onOpenPortal,
  themeMode,
  onThemeChange,
}: {
  bootstrapped: boolean;
  onAuthenticated: (session: AuthSession) => void;
  onOpenPortal: () => void;
  themeMode: ThemeMode;
  onThemeChange: (mode: ThemeMode) => void;
}) {
  const [mode, setMode] = useState<AuthMode>(bootstrapped ? "login" : "bootstrap");
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [bootForm, setBootForm] = useState({ first_name: "", last_name: "", phone: "", email: "", password: "", confirm: "" });
  const [challengeToken, setChallengeToken] = useState("");
  const [mfaCode, setMfaCode] = useState("");
  const [mfaRecovery, setMfaRecovery] = useState("");
  const [useRecoveryAtLogin, setUseRecoveryAtLogin] = useState(false);
  const [recoveryCode, setRecoveryCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [error, setError] = useState("");
  const [ok, setOk] = useState("");
  const [saving, setSaving] = useState(false);

  function switchMode(next: AuthMode) {
    setMode(next);
    setError("");
    setOk("");
    setMfaCode("");
    setMfaRecovery("");
    setUseRecoveryAtLogin(false);
    setRecoveryCode("");
    setNewPassword("");
    setConfirmPassword("");
    setCurrentPassword("");
  }

  async function handleLogin(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      const res = await api<LoginResponse>("/api/auth/login", { method: "POST", body: { identifier, password } });
      if (res.mfa_required && res.challenge_token) {
        setChallengeToken(res.challenge_token);
        setMfaCode("");
        setMfaRecovery("");
        setUseRecoveryAtLogin(false);
        setMode("mfa");
        setPassword("");
        return;
      }
      onAuthenticated(res);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  async function handleMfaVerify(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      const body = useRecoveryAtLogin
        ? { challenge_token: challengeToken, recovery_code: mfaRecovery }
        : { challenge_token: challengeToken, code: mfaCode };
      const res = await api<AuthSession>("/api/auth/mfa/verify", { method: "POST", body });
      onAuthenticated(res);
    } catch (err) {
      setError(errorMessage(err));
      setMfaCode("");
    } finally {
      setSaving(false);
    }
  }

  async function handleBootstrap(e: FormEvent) {
    e.preventDefault();
    if (bootForm.password !== bootForm.confirm) {
      setError("Las contraseñas no coinciden.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      await api("/api/auth/bootstrap", {
        method: "POST",
        body: {
          first_name: bootForm.first_name,
          last_name: bootForm.last_name,
          phone: bootForm.phone,
          email: bootForm.email.trim() || undefined,
          password: bootForm.password,
        },
      });
      const me = await api<AuthSession>("/api/auth/me");
      setOk("Cuenta propietaria creada.");
      onAuthenticated(me);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  async function handleRecoverPassword(e: FormEvent) {
    e.preventDefault();
    setError("");
    if (newPassword.length < 8) {
      setError("La contraseña nueva debe tener al menos 8 caracteres.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("Las contraseñas nuevas no coinciden.");
      return;
    }
    setSaving(true);
    try {
      const res = await api<{ ok: boolean; message?: string }>("/api/auth/recover/password", {
        method: "POST",
        body: { identifier, recovery_code: recoveryCode, new_password: newPassword },
      });
      switchMode("login");
      setOk(res.message || "Contraseña actualizada. Inicie sesión con su nueva contraseña.");
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  async function handleRecoverMfa(e: FormEvent) {
    e.preventDefault();
    setError("");
    setSaving(true);
    try {
      const res = await api<{ ok: boolean; message?: string }>("/api/auth/recover/mfa", {
        method: "POST",
        body: { identifier, current_password: currentPassword, recovery_code: recoveryCode },
      });
      switchMode("login");
      setOk(res.message || "MFA restablecido. Inicie sesión y configure un nuevo autenticador.");
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="auth-shell">
      <div className="auth-card card">
        <div className="auth-brand">
          <div className="brand-mark" aria-hidden="true"><span className="brand-mark__dot" /></div>
          <div>
            <span className="brand-name">MÍO MÍO</span>
            <span className="brand-sub">CRM administrativo</span>
          </div>
        </div>

        {mode === "bootstrap" ? (
          <>
            <h1 className="auth-title">Configuración inicial</h1>
            <p className="auth-lead">
              No existen usuarios registrados. Crea la cuenta propietaria inicial. Este formulario solo está disponible mientras no haya usuarios.
            </p>
            <FormSuccess message={ok} />
            <ErrorBanner message={error} />
            <form className="form" onSubmit={handleBootstrap}>
              <div className="form-grid">
                <label className="field"><span className="field__label">Nombres *</span><input className="input" value={bootForm.first_name} onChange={(e) => setBootForm({ ...bootForm, first_name: e.target.value })} required autoComplete="given-name" /></label>
                <label className="field"><span className="field__label">Apellidos *</span><input className="input" value={bootForm.last_name} onChange={(e) => setBootForm({ ...bootForm, last_name: e.target.value })} required autoComplete="family-name" /></label>
                <label className="field"><span className="field__label">Teléfono *</span><input className="input" value={bootForm.phone} onChange={(e) => setBootForm({ ...bootForm, phone: e.target.value })} required autoComplete="tel" /></label>
                <label className="field"><span className="field__label">Email</span><input className="input" type="email" value={bootForm.email} onChange={(e) => setBootForm({ ...bootForm, email: e.target.value })} autoComplete="email" /></label>
                <label className="field"><span className="field__label">Contraseña *</span><input className="input" type="password" value={bootForm.password} onChange={(e) => setBootForm({ ...bootForm, password: e.target.value })} minLength={8} required autoComplete="new-password" /></label>
                <label className="field"><span className="field__label">Confirmar contraseña *</span><input className="input" type="password" value={bootForm.confirm} onChange={(e) => setBootForm({ ...bootForm, confirm: e.target.value })} minLength={8} required autoComplete="new-password" /></label>
              </div>
              <div className="form-actions">
                <button type="submit" className="btn btn--primary" disabled={saving}>{saving ? "Creando..." : "Crear propietario"}</button>
              </div>
            </form>
          </>
        ) : mode === "mfa" ? (
          <>
            <h1 className="auth-title">Verificación en dos pasos</h1>
            <p className="auth-lead">
              Ingresa el código de 6 dígitos de tu aplicación autenticadora o usa un código de recuperación de un solo uso.
            </p>
            <ErrorBanner message={error} />
            <form className="form" onSubmit={handleMfaVerify}>
              {useRecoveryAtLogin ? (
                <label className="field">
                  <span className="field__label">Código de recuperación *</span>
                  <input className="input mono" value={mfaRecovery} onChange={(e) => setMfaRecovery(e.target.value)} placeholder="XXXX-XXXX-XXXX-XXXX-XXXX" required autoComplete="one-time-code" />
                </label>
              ) : (
                <label className="field">
                  <span className="field__label">Código TOTP *</span>
                  <input className="input mono" inputMode="numeric" value={mfaCode} onChange={(e) => setMfaCode(e.target.value.replace(/\D/g, "").slice(0, 6))} placeholder="123456" required autoComplete="one-time-code" />
                </label>
              )}
              <div className="form-actions">
                <button type="submit" className="btn btn--primary" disabled={saving}>{saving ? "Verificando..." : "Verificar"}</button>
                <button type="button" className="btn btn--ghost" onClick={() => { setUseRecoveryAtLogin((v) => !v); setError(""); }} disabled={saving}>
                  {useRecoveryAtLogin ? "Usar código TOTP" : "Usar código de recuperación"}
                </button>
              </div>
            </form>
            <div className="auth-footer">
              <button type="button" className="link-btn" onClick={() => switchMode("login")}>Volver al inicio de sesión</button>
            </div>
          </>
        ) : mode === "recover-password" ? (
          <>
            <h1 className="auth-title">Recuperar contraseña</h1>
            <p className="auth-lead">Usa uno de tus códigos de recuperación de un solo uso. Se cerrarán todas las sesiones activas.</p>
            <ErrorBanner message={error} />
            <form className="form" onSubmit={handleRecoverPassword}>
              <label className="field">
                <span className="field__label">Teléfono o email *</span>
                <input className="input" value={identifier} onChange={(e) => setIdentifier(e.target.value)} required autoComplete="username" />
              </label>
              <label className="field">
                <span className="field__label">Código de recuperación *</span>
                <input className="input mono" value={recoveryCode} onChange={(e) => setRecoveryCode(e.target.value)} required autoComplete="one-time-code" />
              </label>
              <label className="field">
                <span className="field__label">Contraseña nueva *</span>
                <input className="input" type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} minLength={8} required autoComplete="new-password" />
              </label>
              <label className="field">
                <span className="field__label">Confirmar contraseña nueva *</span>
                <input className="input" type="password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} minLength={8} required autoComplete="new-password" />
              </label>
              <div className="form-actions">
                <button type="submit" className="btn btn--primary" disabled={saving}>{saving ? "Procesando..." : "Restablecer contraseña"}</button>
                <button type="button" className="btn btn--ghost" onClick={() => switchMode("login")} disabled={saving}>Cancelar</button>
              </div>
            </form>
          </>
        ) : mode === "recover-mfa" ? (
          <>
            <h1 className="auth-title">Recuperar MFA</h1>
            <p className="auth-lead">Ingresa tu contraseña actual y un código de recuperación de un solo uso para restablecer el autenticador. Se cerrarán todas las sesiones activas.</p>
            <ErrorBanner message={error} />
            <form className="form" onSubmit={handleRecoverMfa}>
              <label className="field">
                <span className="field__label">Teléfono o email *</span>
                <input className="input" value={identifier} onChange={(e) => setIdentifier(e.target.value)} required autoComplete="username" />
              </label>
              <label className="field">
                <span className="field__label">Contraseña actual *</span>
                <input className="input" type="password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} required autoComplete="current-password" />
              </label>
              <label className="field">
                <span className="field__label">Código de recuperación *</span>
                <input className="input mono" value={recoveryCode} onChange={(e) => setRecoveryCode(e.target.value)} required autoComplete="one-time-code" />
              </label>
              <div className="form-actions">
                <button type="submit" className="btn btn--primary" disabled={saving}>{saving ? "Procesando..." : "Restablecer MFA"}</button>
                <button type="button" className="btn btn--ghost" onClick={() => switchMode("login")} disabled={saving}>Cancelar</button>
              </div>
            </form>
          </>
        ) : (
          <>
            <h1 className="auth-title">Iniciar sesión</h1>
            <p className="auth-lead">Accede con tu teléfono o email y contraseña. Tras 5 intentos fallidos la cuenta se bloquea por 15 minutos.</p>
            <FormSuccess message={ok} />
            <ErrorBanner message={error} />
            <form className="form" onSubmit={handleLogin}>
              <label className="field">
                <span className="field__label">Teléfono o email *</span>
                <input className="input" value={identifier} onChange={(e) => setIdentifier(e.target.value)} placeholder="owner@local.test o 70000001" required autoComplete="username" />
              </label>
              <label className="field">
                <span className="field__label">Contraseña *</span>
                <input className="input" type="password" value={password} onChange={(e) => setPassword(e.target.value)} required autoComplete="current-password" />
              </label>
              <div className="form-actions">
                <button type="submit" className="btn btn--primary" disabled={saving}>{saving ? "Ingresando..." : "Ingresar"}</button>
              </div>
            </form>
            <div className="auth-footer">
              <button type="button" className="btn btn--ghost btn--small" onClick={onOpenPortal}>Soy cliente — ir al portal</button>
              <button type="button" className="link-btn" onClick={() => switchMode("recover-password")}>Recuperar contraseña</button>
              <button type="button" className="link-btn" onClick={() => switchMode("recover-mfa")}>Recuperar MFA</button>
              {bootstrapped && (
                <button type="button" className="link-btn" onClick={() => switchMode("bootstrap")}>
                  ¿Primer uso? Crear propietario
                </button>
              )}
            </div>
          </>
        )}

        <div className="auth-theme">
          <ThemeSelector value={themeMode} onChange={onThemeChange} />
        </div>
      </div>
    </div>
  );
}

function PasswordChangeScreen({
  user,
  forced,
  onDone,
  onCancel,
  onLogout,
  themeMode,
  onThemeChange,
}: {
  user: AuthSession["user"];
  forced: boolean;
  onDone: () => void;
  onCancel?: () => void;
  onLogout: () => void;
  themeMode: ThemeMode;
  onThemeChange: (mode: ThemeMode) => void;
}) {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    if (newPassword.length < 8) {
      setError("La contraseña nueva debe tener al menos 8 caracteres.");
      return;
    }
    if (newPassword !== confirm) {
      setError("Las contraseñas nuevas no coinciden.");
      return;
    }
    if (newPassword === currentPassword) {
      setError("La contraseña nueva debe ser distinta de la actual.");
      return;
    }
    setSaving(true);
    try {
      await api("/api/auth/change-password", {
        method: "POST",
        body: { current_password: currentPassword, new_password: newPassword },
      });
      onDone();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="auth-shell">
      <div className="auth-card card">
        <div className="auth-brand">
          <div className="brand-mark" aria-hidden="true"><span className="brand-mark__dot" /></div>
          <div>
            <span className="brand-name">MÍO MÍO</span>
            <span className="brand-sub">Seguridad de la cuenta</span>
          </div>
        </div>
        <h1 className="auth-title">{forced ? "Cambia tu contraseña" : "Cambiar contraseña"}</h1>
        <p className="auth-lead">
          {forced
            ? `${user.first_name}, tu cuenta usa una contraseña temporal. Debes establecer una contraseña nueva para continuar.`
            : "Ingresa tu contraseña actual y define una contraseña nueva de al menos 8 caracteres. Se cerrarán tus otras sesiones activas."}
        </p>
        <ErrorBanner message={error} />
        <form className="form" onSubmit={handleSubmit}>
          <label className="field">
            <span className="field__label">Contraseña actual *</span>
            <input className="input" type="password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} required autoComplete="current-password" />
          </label>
          <label className="field">
            <span className="field__label">Contraseña nueva *</span>
            <input className="input" type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} minLength={8} required autoComplete="new-password" />
          </label>
          <label className="field">
            <span className="field__label">Confirmar contraseña nueva *</span>
            <input className="input" type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} minLength={8} required autoComplete="new-password" />
          </label>
          <div className="form-actions">
            <button type="submit" className="btn btn--primary" disabled={saving}>{saving ? "Guardando..." : "Guardar contraseña"}</button>
            {!forced && onCancel && (
              <button type="button" className="btn btn--ghost" onClick={onCancel} disabled={saving}>Cancelar</button>
            )}
          </div>
        </form>
        <div className="auth-footer">
          <button type="button" className="btn btn--ghost btn--small" onClick={onLogout}>Cerrar sesión</button>
        </div>
        <div className="auth-theme">
          <ThemeSelector value={themeMode} onChange={onThemeChange} />
        </div>
      </div>
    </div>
  );
}

function RecoveryCodesList({ codes, warning }: { codes: string[]; warning?: string }) {
  return (
    <div className="form form--boxed">
      <p className="form__title">Códigos de recuperación</p>
      {warning && <p className="field__hint">{warning}</p>}
      <div className="code-grid" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(190px, 1fr))", gap: 8, margin: "12px 0" }}>
        {codes.map((c) => (
          <code key={c} className="mono" style={{ padding: "6px 10px", border: "1px solid var(--border, #d0d5dd)", borderRadius: 6 }}>{c}</code>
        ))}
      </div>
      <p className="field__hint">Guárdalos en un lugar seguro. Cada código es de un solo uso y no se volverá a mostrar.</p>
    </div>
  );
}

function MfaEnrollmentScreen({
  onDone,
  onLogout,
  themeMode,
  onThemeChange,
}: {
  onDone: (session: AuthSession) => void;
  onLogout: () => void;
  themeMode: ThemeMode;
  onThemeChange: (mode: ThemeMode) => void;
}) {
  const [setup, setSetup] = useState<MfaSetupResponse | null>(null);
  const [code, setCode] = useState("");
  const [recoveryCodes, setRecoveryCodes] = useState<string[] | null>(null);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    async function init() {
      try {
        const res = await api<MfaSetupResponse>("/api/auth/mfa/setup", { method: "POST", body: {} });
        if (cancelled) return;
        setSetup(res);
      } catch (err) {
        if (!cancelled) setError(errorMessage(err));
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    init();
    return () => { cancelled = true; };
  }, []);

  async function handleEnable(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      const res = await api<RecoveryCodesResponse>("/api/auth/mfa/enable", { method: "POST", body: { code } });
      setRecoveryCodes(res.recovery_codes);
      setSetup(null);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  async function handleContinue() {
    setSaving(true);
    try {
      const me = await api<AuthSession>("/api/auth/me");
      onDone(me);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="auth-shell">
      <div className="auth-card card">
        <div className="auth-brand">
          <div className="brand-mark" aria-hidden="true"><span className="brand-mark__dot" /></div>
          <div>
            <span className="brand-name">MÍO MÍO</span>
            <span className="brand-sub">Seguridad de la cuenta</span>
          </div>
        </div>
        <h1 className="auth-title">Configurar autenticación multifactor</h1>
        <p className="auth-lead">
          Las cuentas con privilegios administrativos requieren MFA TOTP. Configura una aplicación autenticadora (Google Authenticator, Microsoft Authenticator, 1Password, etc.).
        </p>
        <ErrorBanner message={error} />
        {loading ? (
          <Spinner label="Generando secreto MFA..." />
        ) : recoveryCodes ? (
          <>
            <RecoveryCodesList codes={recoveryCodes} warning="Estos códigos sustituyen al segundo factor si pierdes tu autenticador." />
            <div className="form-actions">
              <button type="button" className="btn btn--primary" onClick={handleContinue} disabled={saving}>
                {saving ? "Continuando..." : "Ya guardé mis códigos, continuar"}
              </button>
            </div>
          </>
        ) : setup ? (
          <form className="form" onSubmit={handleEnable}>
            <div className="form form--boxed">
              <p className="form__title">1. Clave manual</p>
              <p className="mono" style={{ wordBreak: "break-all", fontSize: 16 }}>{setup.secret}</p>
              <p className="field__hint">Cuenta: {setup.account} · Emisor: {setup.issuer} · {setup.digits} dígitos / {setup.period}s</p>
              <p className="field__hint" style={{ wordBreak: "break-all" }}>URI otpauth: <span className="mono">{setup.otpauth_url}</span></p>
            </div>
            <label className="field">
              <span className="field__label">2. Código de verificación de 6 dígitos *</span>
              <input className="input mono" inputMode="numeric" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))} placeholder="123456" required autoComplete="one-time-code" />
            </label>
            <div className="form-actions">
              <button type="submit" className="btn btn--primary" disabled={saving || code.length !== 6}>
                {saving ? "Activando..." : "Activar MFA"}
              </button>
            </div>
          </form>
        ) : (
          <div className="form-actions">
            <button type="button" className="btn btn--ghost" onClick={handleContinue} disabled={saving}>Reintentar / continuar</button>
          </div>
        )}
        <div className="auth-footer">
          <button type="button" className="btn btn--ghost btn--small" onClick={onLogout}>Cerrar sesión</button>
        </div>
        <div className="auth-theme">
          <ThemeSelector value={themeMode} onChange={onThemeChange} />
        </div>
      </div>
    </div>
  );
}

function SecurityScreen({
  session,
  onClose,
  onChangePassword,
  onLogout,
  onRefresh,
}: {
  session: AuthSession;
  onClose: () => void;
  onChangePassword: () => void;
  onLogout: () => void;
  onRefresh: () => void;
}) {
  const [sessions, setSessions] = useState<AdminSession[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [busy, setBusy] = useState(false);
  const [setup, setSetup] = useState<MfaSetupResponse | null>(null);
  const [setupCode, setSetupCode] = useState("");
  const [recoveryCodes, setRecoveryCodes] = useState<string[] | null>(null);
  const [regenPassword, setRegenPassword] = useState("");
  const [regenCode, setRegenCode] = useState("");
  const [resetPassword, setResetPassword] = useState("");
  const [resetRecoveryCode, setResetRecoveryCode] = useState("");

  async function loadSessions() {
    setLoading(true);
    try {
      const res = await api<{ sessions: AdminSession[] }>("/api/auth/sessions");
      setSessions(res.sessions);
      setError("");
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let cancelled = false;
    api<{ sessions: AdminSession[] }>("/api/auth/sessions")
      .then((res) => {
        if (cancelled) return;
        setSessions(res.sessions);
        setError("");
      })
      .catch((err) => { if (!cancelled) setError(errorMessage(err)); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, []);

  async function revokeSession(s: AdminSession) {
    if (!window.confirm(s.current ? "¿Cerrar tu sesión actual?" : "¿Revocar esta sesión?")) return;
    setBusy(true);
    setError("");
    try {
      await api(`/api/auth/sessions/${s.id}/revoke`, { method: "POST", body: {} });
      if (s.current) {
        onLogout();
        return;
      }
      setInfo("Sesión revocada.");
      await loadSessions();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function revokeOthers() {
    setBusy(true);
    setError("");
    try {
      const res = await api<{ ok: boolean; revoked: number }>("/api/auth/sessions/revoke-others", { method: "POST", body: {} });
      setInfo(`Sesiones revocadas: ${res.revoked}.`);
      await loadSessions();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function startSetup() {
    setBusy(true);
    setError("");
    setInfo("");
    try {
      const res = await api<MfaSetupResponse>("/api/auth/mfa/setup", { method: "POST", body: {} });
      setSetup(res);
      setSetupCode("");
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function confirmSetup(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const res = await api<RecoveryCodesResponse>("/api/auth/mfa/enable", { method: "POST", body: { code: setupCode } });
      setSetup(null);
      setRecoveryCodes(res.recovery_codes);
      setInfo("MFA activado. Guarda tus códigos de recuperación.");
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function regenerateRecovery(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const res = await api<RecoveryCodesResponse>("/api/auth/mfa/recovery-codes/regenerate", {
        method: "POST",
        body: { current_password: regenPassword, code: regenCode },
      });
      setRecoveryCodes(res.recovery_codes);
      setRegenPassword("");
      setRegenCode("");
      setInfo("Códigos de recuperación regenerados; los anteriores quedaron invalidados.");
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function resetMfa(e: FormEvent) {
    e.preventDefault();
    if (!window.confirm("¿Restablecer MFA con un código de recuperación? Se revocarán tus otras sesiones.")) return;
    setBusy(true);
    setError("");
    try {
      await api("/api/auth/mfa/reset", {
        method: "POST",
        body: { current_password: resetPassword, recovery_code: resetRecoveryCode },
      });
      setResetPassword("");
      setResetRecoveryCode("");
      setRecoveryCodes(null);
      setInfo("MFA restablecido. Si tu rol lo exige, configura un nuevo autenticador.");
      await loadSessions();
      onRefresh();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  const mfaEnabled = Boolean(session.user.mfa_enabled);

  return (
    <div className="auth-shell">
      <div className="auth-card card" style={{ maxWidth: 820 }}>
        <div className="auth-brand">
          <div className="brand-mark" aria-hidden="true"><span className="brand-mark__dot" /></div>
          <div>
            <span className="brand-name">MÍO MÍO</span>
            <span className="brand-sub">Seguridad de la cuenta</span>
          </div>
        </div>
        <h1 className="auth-title">Seguridad</h1>
        <p className="auth-lead">Sesiones activas, autenticación multifactor y recuperación para {session.user.first_name} {session.user.last_name}.</p>
        <FormSuccess message={info} />
        <ErrorBanner message={error} />

        <div className="stack">
          <div className="form form--boxed">
            <p className="form__title">Sesiones activas</p>
            {loading ? (
              <Spinner label="Cargando sesiones..." />
            ) : sessions.length === 0 ? (
              <p className="field__hint">No hay sesiones activas.</p>
            ) : (
              <div className="table-wrap table-wrap--flush">
                <table className="table">
                  <thead><tr><th>Inicio</th><th>Última actividad</th><th>Expira</th><th>MFA</th><th>Dispositivo</th><th></th></tr></thead>
                  <tbody>
                    {sessions.map((s) => (
                      <tr key={s.id}>
                        <td>{formatDateTime(s.created_at)}{s.current ? " (actual)" : ""}</td>
                        <td>{formatDateTime(s.last_seen_at ?? s.created_at)}</td>
                        <td>{formatDateTime(s.expires_at)}</td>
                        <td>{s.mfa_verified ? "Sí" : "No"}</td>
                        <td className="small-text">{s.user_agent ? s.user_agent.slice(0, 60) : "—"}</td>
                        <td><button type="button" className="btn btn--small btn--ghost" onClick={() => revokeSession(s)} disabled={busy}>Revocar</button></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <div className="form-actions">
              <button type="button" className="btn btn--ghost btn--small" onClick={revokeOthers} disabled={busy}>Revocar todas las demás</button>
              <button type="button" className="btn btn--ghost btn--small" onClick={onChangePassword}>Cambiar contraseña</button>
            </div>
          </div>

          <div className="form form--boxed">
            <p className="form__title">Autenticación multifactor (MFA TOTP)</p>
            <p className="field__hint">Estado: {mfaEnabled ? "Activada" : "Desactivada"}. Las cuentas con privilegios administrativos deben mantenerla activa.</p>
            {recoveryCodes && <RecoveryCodesList codes={recoveryCodes} />}
            {setup ? (
              <form className="form" onSubmit={confirmSetup}>
                <p className="mono" style={{ wordBreak: "break-all", fontSize: 16 }}>{setup.secret}</p>
                <p className="field__hint" style={{ wordBreak: "break-all" }}>URI otpauth: <span className="mono">{setup.otpauth_url}</span></p>
                <label className="field">
                  <span className="field__label">Código de verificación de 6 dígitos *</span>
                  <input className="input mono" inputMode="numeric" value={setupCode} onChange={(e) => setSetupCode(e.target.value.replace(/\D/g, "").slice(0, 6))} required autoComplete="one-time-code" />
                </label>
                <div className="form-actions">
                  <button type="submit" className="btn btn--primary" disabled={busy || setupCode.length !== 6}>Activar MFA</button>
                  <button type="button" className="btn btn--ghost" onClick={() => setSetup(null)} disabled={busy}>Cancelar</button>
                </div>
              </form>
            ) : !mfaEnabled ? (
              <div className="form-actions">
                <button type="button" className="btn btn--primary btn--small" onClick={startSetup} disabled={busy}>Activar MFA</button>
              </div>
            ) : (
              <>
                <form className="form" onSubmit={regenerateRecovery}>
                  <p className="form__title">Regenerar códigos de recuperación</p>
                  <div className="form-grid">
                    <label className="field"><span className="field__label">Contraseña actual *</span><input className="input" type="password" value={regenPassword} onChange={(e) => setRegenPassword(e.target.value)} required autoComplete="current-password" /></label>
                    <label className="field"><span className="field__label">Código TOTP actual *</span><input className="input mono" inputMode="numeric" value={regenCode} onChange={(e) => setRegenCode(e.target.value.replace(/\D/g, "").slice(0, 6))} required autoComplete="one-time-code" /></label>
                  </div>
                  <div className="form-actions">
                    <button type="submit" className="btn btn--ghost btn--small" disabled={busy}>Regenerar códigos</button>
                  </div>
                </form>
                <form className="form" onSubmit={resetMfa}>
                  <p className="form__title">Restablecer MFA con código de recuperación</p>
                  <div className="form-grid">
                    <label className="field"><span className="field__label">Contraseña actual *</span><input className="input" type="password" value={resetPassword} onChange={(e) => setResetPassword(e.target.value)} required autoComplete="current-password" /></label>
                    <label className="field"><span className="field__label">Código de recuperación *</span><input className="input mono" value={resetRecoveryCode} onChange={(e) => setResetRecoveryCode(e.target.value)} required autoComplete="one-time-code" /></label>
                  </div>
                  <div className="form-actions">
                    <button type="submit" className="btn btn--ghost btn--small" disabled={busy}>Restablecer MFA</button>
                  </div>
                </form>
              </>
            )}
          </div>
        </div>

        <div className="auth-footer">
          <button type="button" className="btn btn--primary btn--small" onClick={onClose}>Volver al CRM</button>
          <button type="button" className="btn btn--ghost btn--small" onClick={onLogout}>Cerrar sesión</button>
        </div>
      </div>
    </div>
  );
}

export default function App() {
  const [themeMode, setThemeMode] = useState<ThemeMode>(() => getStoredTheme());
  const [systemTheme, setSystemTheme] = useState<ResolvedTheme>(() => getSystemTheme());
  const resolvedTheme: ResolvedTheme = themeMode === "system" ? systemTheme : themeMode;

  const [portalMode, setPortalMode] = useState<boolean>(() => {
    if (typeof window === "undefined") return false;
    const path = window.location.pathname.replace(/\/+$/, "");
    return path.endsWith("/portal") || window.location.search.includes("portal=1") || window.location.hash === "#portal";
  });

  const [checking, setChecking] = useState(true);
  const [bootstrapped, setBootstrapped] = useState(true);
  const [auth, setAuth] = useState<AuthSession | null>(null);
  const [authError, setAuthError] = useState("");
  const [health, setHealth] = useState<HealthInfo | null>(null);
  const [healthError, setHealthError] = useState(false);

  const [activeModule, setActiveModule] = useState<ModuleId>("dashboard");
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [passwordChangeOpen, setPasswordChangeOpen] = useState(false);
  const [securityOpen, setSecurityOpen] = useState(false);
  const [toast, setToast] = useState<ToastState | null>(null);

  function handleThemeChange(mode: ThemeMode) {
    setThemeMode(mode);
    const nextResolved = mode === "system" ? getSystemTheme() : mode;
    if (mode === "system") setSystemTheme(nextResolved);
    applyTheme(mode, nextResolved);
    try {
      window.localStorage.setItem(THEME_KEY, mode);
    } catch {
      /* ignore */
    }
  }

  useEffect(() => {
    applyTheme(themeMode, resolvedTheme);
  }, [themeMode, resolvedTheme]);

  useEffect(() => {
    if (themeMode !== "system") return;
    const mql = window.matchMedia("(prefers-color-scheme: dark)");
    const handler = () => {
      const next = mql.matches ? "dark" : "light";
      setSystemTheme(next);
      applyTheme("system", next);
    };
    mql.addEventListener("change", handler);
    return () => mql.removeEventListener("change", handler);
  }, [themeMode]);

  useEffect(() => {
    if (!mobileNavOpen) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setMobileNavOpen(false);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mobileNavOpen]);

  useEffect(() => {
    if (!toast) return;
    const id = window.setTimeout(() => setToast(null), 5000);
    return () => window.clearTimeout(id);
  }, [toast]);

  useEffect(() => {
    let cancelled = false;
    api<HealthInfo>("/api/health")
      .then((res) => { if (!cancelled) { setHealth(res); setHealthError(false); } })
      .catch(() => { if (!cancelled) { setHealth(null); setHealthError(true); } });
    return () => { cancelled = true; };
  }, [auth, portalMode]);

  useEffect(() => {
    let cancelled = false;
    async function init() {
      setChecking(true);
      setAuthError("");
      try {
        const status = await api<{ bootstrapped: boolean }>("/api/auth/status");
        if (cancelled) return;
        setBootstrapped(Boolean(status.bootstrapped));
        if (status.bootstrapped) {
          try {
            const me = await api<AuthSession>("/api/auth/me");
            if (cancelled) return;
            setAuth(me);
          } catch {
            if (cancelled) return;
            setAuth(null);
          }
        } else {
          setAuth(null);
        }
      } catch (err) {
        if (!cancelled) setAuthError(errorMessage(err));
      } finally {
        if (!cancelled) setChecking(false);
      }
    }
    init();
    return () => { cancelled = true; };
  }, []);

  function notify(message: string, tone: Tone = "success") {
    setToast({ id: Date.now(), message, tone });
  }

  function can(permission: string): boolean {
    if (!auth) return false;
    const perms = auth.permissions ?? [];
    return permission.split("|").some((p) => perms.includes(p.trim()));
  }

  async function handleLogout() {
    try {
      await api("/api/auth/logout", { method: "POST", body: {} });
    } catch {
      /* ignore */
    }
    setAuth(null);
    setActiveModule("dashboard");
    setMobileNavOpen(false);
    setPasswordChangeOpen(false);
    setSecurityOpen(false);
  }

  function handlePasswordChanged() {
    setAuth((prev) => (prev ? { ...prev, user: { ...prev.user, must_change_password: false } } : prev));
    setPasswordChangeOpen(false);
    notify("Contraseña actualizada correctamente.");
  }

  async function refreshSession() {
    try {
      const me = await api<AuthSession>("/api/auth/me");
      setAuth(me);
    } catch {
      setAuth(null);
      setSecurityOpen(false);
    }
  }

  function handleNavigate(id: ModuleId) {
    setActiveModule(id);
    setMobileNavOpen(false);
  }

  function closePortal() {
    setPortalMode(false);
    try {
      const path = window.location.pathname.replace(/\/portal\/?$/, "") || "/";
      window.history.replaceState(null, "", path);
    } catch {
      /* ignore */
    }
  }

  if (portalMode) {
    return (
      <>
        <Portal onExit={closePortal} />
        {toast && <Toast message={toast.message} tone={toast.tone} onDismiss={() => setToast(null)} />}
      </>
    );
  }

  if (checking) {
    return (
      <div className="auth-shell">
        <Spinner label="Cargando CRM..." />
      </div>
    );
  }

  if (!auth) {
    return (
      <div className="app app--auth">
        {authError && (
          <div className="auth-error-wrap">
            <ErrorBanner message={`No se pudo conectar con la API del CRM: ${authError}. Verifica que el worker esté ejecutándose en el puerto 8788.`} />
          </div>
        )}
        <AuthScreen
          bootstrapped={bootstrapped}
          onAuthenticated={(session) => { setAuth(session); setActiveModule("dashboard"); setBootstrapped(true); setPasswordChangeOpen(false); setSecurityOpen(false); }}
          onOpenPortal={() => setPortalMode(true)}
          themeMode={themeMode}
          onThemeChange={handleThemeChange}
        />
        {toast && <Toast message={toast.message} tone={toast.tone} onDismiss={() => setToast(null)} />}
      </div>
    );
  }

  if (auth.user.must_change_password) {
    return (
      <PasswordChangeScreen
        user={auth.user}
        forced
        onDone={handlePasswordChanged}
        onLogout={handleLogout}
        themeMode={themeMode}
        onThemeChange={handleThemeChange}
      />
    );
  }

  if (auth.mfa_enrollment_required) {
    return (
      <MfaEnrollmentScreen
        onDone={(session) => { setAuth(session); setSecurityOpen(false); notify("MFA activado correctamente."); }}
        onLogout={handleLogout}
        themeMode={themeMode}
        onThemeChange={handleThemeChange}
      />
    );
  }

  if (passwordChangeOpen) {
    return (
      <PasswordChangeScreen
        user={auth.user}
        forced={false}
        onDone={handlePasswordChanged}
        onCancel={() => setPasswordChangeOpen(false)}
        onLogout={handleLogout}
        themeMode={themeMode}
        onThemeChange={handleThemeChange}
      />
    );
  }

  if (securityOpen) {
    return (
      <SecurityScreen
        session={auth}
        onClose={() => setSecurityOpen(false)}
        onChangePassword={() => { setSecurityOpen(false); setPasswordChangeOpen(true); }}
        onLogout={handleLogout}
        onRefresh={refreshSession}
      />
    );
  }

  const allowedNav = NAV_ITEMS.filter((item) => !item.permission || can(item.permission));
  const activeItem = allowedNav.find((item) => item.id === activeModule) ?? allowedNav[0];
  const currentId: ModuleId = activeItem.id;
  const moduleProps = { can, notify, user: auth.user };

  return (
    <div className="app">
      <a className="skip-link" href="#main-content">Saltar al contenido</a>

      <aside className={`sidebar ${mobileNavOpen ? "sidebar--open" : ""}`}>
        <div className="sidebar__inner">
          <div className="sidebar__brand">
            <div className="brand-mark" aria-hidden="true"><span className="brand-mark__dot" /></div>
            <div className="brand-text">
              <span className="brand-name">MÍO MÍO</span>
              <span className="brand-sub">CRM</span>
            </div>
          </div>

          <div className="sidebar__section">
            <p className="sidebar__section-label">Gestión</p>
            <nav className="nav" id="sidebar-nav" aria-label="Módulos del CRM">
              <ul className="nav__list">
                {allowedNav.map((item) => (
                  <li key={item.id}>
                    <button
                      type="button"
                      className={`nav__item ${currentId === item.id ? "nav__item--active" : ""}`}
                      onClick={() => handleNavigate(item.id)}
                      aria-current={currentId === item.id ? "page" : undefined}
                    >
                      <span className="nav__icon" aria-hidden="true"><Icon name={item.icon} /></span>
                      <span className="nav__label">{item.label}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </nav>
          </div>

          <div className="sidebar__footer">
            <div className="sidebar__theme-compact">
              <p className="sidebar__section-label">Apariencia</p>
              <ThemeSelector value={themeMode} onChange={handleThemeChange} />
            </div>
            <div className="sidebar__env">
              <span className="sidebar__env-label">Entorno</span>
              <span className="sidebar__env-value">{health?.environment ?? "development"}</span>
            </div>
            <p className="sidebar__version">MVP local · {formatDateTime(health?.timestamp ?? new Date().toISOString())}</p>
          </div>
        </div>
      </aside>

      {mobileNavOpen && (
        <button type="button" className="sidebar-overlay" aria-label="Cerrar menú" onClick={() => setMobileNavOpen(false)} />
      )}

      <div className="app-main">
        <header className="topbar">
          <div className="topbar__left">
            <button
              type="button"
              className="mobile-menu-btn"
              aria-label={mobileNavOpen ? "Cerrar menú" : "Abrir menú"}
              aria-expanded={mobileNavOpen}
              aria-controls="sidebar-nav"
              onClick={() => setMobileNavOpen((v) => !v)}
            >
              <Icon name={mobileNavOpen ? "close" : "menu"} />
            </button>
            <div className="topbar__breadcrumb">
              <span className="topbar__breadcrumb-root">MÍO MÍO CRM</span>
              <span className="topbar__breadcrumb-sep" aria-hidden="true">/</span>
              <span className="topbar__breadcrumb-current">{activeItem.label}</span>
            </div>
          </div>
          <div className="topbar__right">
            <span className="topbar__env-pill" title="Estado de la API">
              <span className={`topbar__env-dot topbar__env-dot--${health ? "ok" : healthError ? "error" : "loading"}`} aria-hidden="true" />
              <span className="topbar__env-text">{health ? "API conectada" : healthError ? "API sin conexión" : "Conectando..."}</span>
            </span>
            <div className="user-chip">
              <span className="user-chip__avatar" aria-hidden="true">{auth.user.first_name.slice(0, 1)}{auth.user.last_name.slice(0, 1)}</span>
              <span className="user-chip__info">
                <span className="user-chip__name">{auth.user.first_name} {auth.user.last_name}</span>
                <span className="user-chip__role">{auth.user.role_name || auth.user.role_code}</span>
              </span>
            </div>
            <button type="button" className="btn btn--ghost btn--small" onClick={() => setSecurityOpen(true)} title="Seguridad de mi cuenta">
              <Icon name="key" size={16} /> <span className="hide-sm">Seguridad</span>
            </button>
            <button type="button" className="btn btn--ghost btn--small" onClick={handleLogout} title="Cerrar sesión">
              <Icon name="logout" size={16} /> <span className="hide-sm">Salir</span>
            </button>
          </div>
        </header>

        <main id="main-content" className="content" tabIndex={-1}>
          {currentId === "dashboard" && (
            <Dashboard
              onNavigate={(id) => {
                const target = NAV_ITEMS.find((item) => item.id === id);
                if (target) handleNavigate(target.id);
              }}
              can={can}
            />
          )}
          {currentId === "customers" && <Customers {...moduleProps} />}
          {currentId === "catalog" && <Catalog {...moduleProps} />}
          {currentId === "approvals" && <Approvals {...moduleProps} />}
          {currentId === "sales" && <Sales {...moduleProps} />}
          {currentId === "cash" && <Cash {...moduleProps} />}
          {currentId === "reports" && <Reports />}
          {currentId === "club" && <Club {...moduleProps} />}
          {currentId === "notifications" && <Notifications {...moduleProps} />}
          {currentId === "settings" && <Settings {...moduleProps} />}
        </main>
      </div>

      {toast && <Toast message={toast.message} tone={toast.tone} onDismiss={() => setToast(null)} />}
    </div>
  );
}
