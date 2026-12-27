import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import "./App.css";
import "./modules.css";
import { api, errorMessage } from "./api";
import { ErrorBanner, FormSuccess, Icon, Spinner, Toast } from "./components";
import { formatDateTime } from "./format";
import type { AuthSession, HealthInfo } from "./types";
import type { Tone } from "./format";
import Dashboard from "./modules/Dashboard";
import Customers from "./modules/Customers";
import Catalog from "./modules/Catalog";
import Sales from "./modules/Sales";
import Cash from "./modules/Cash";
import Reports from "./modules/Reports";
import Club from "./modules/Club";
import Notifications from "./modules/Notifications";
import Settings from "./modules/Settings";
import Portal from "./modules/Portal";

type ModuleId = "dashboard" | "customers" | "catalog" | "sales" | "cash" | "reports" | "club" | "notifications" | "settings";
type ThemeMode = "light" | "dark" | "system";
type ResolvedTheme = "light" | "dark";
type ToastState = { id: number; message: string; tone: Tone };

const THEME_KEY = "mio-mio-crm-theme";

const NAV_ITEMS: { id: ModuleId; label: string; icon: string; permission?: string }[] = [
  { id: "dashboard", label: "Inicio", icon: "home" },
  { id: "customers", label: "Clientes", icon: "customers", permission: "customers.read" },
  { id: "catalog", label: "Catálogo", icon: "catalog", permission: "products.read" },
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
  const [mode, setMode] = useState<"login" | "bootstrap">(bootstrapped ? "login" : "bootstrap");
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [bootForm, setBootForm] = useState({ first_name: "", last_name: "", phone: "", email: "", password: "", confirm: "" });
  const [error, setError] = useState("");
  const [ok, setOk] = useState("");
  const [saving, setSaving] = useState(false);

  async function handleLogin(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      const res = await api<AuthSession>("/api/auth/login", { method: "POST", body: { identifier, password } });
      onAuthenticated(res);
    } catch (err) {
      setError(errorMessage(err));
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
        ) : (
          <>
            <h1 className="auth-title">Iniciar sesión</h1>
            <p className="auth-lead">Accede con tu teléfono o email y contraseña. Tras 5 intentos fallidos la cuenta se bloquea por 15 minutos.</p>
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
              {bootstrapped && (
                <button type="button" className="link-btn" onClick={() => { setMode("bootstrap"); setError(""); }}>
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
          onAuthenticated={(session) => { setAuth(session); setActiveModule("dashboard"); setBootstrapped(true); }}
          onOpenPortal={() => setPortalMode(true)}
          themeMode={themeMode}
          onThemeChange={handleThemeChange}
        />
        {toast && <Toast message={toast.message} tone={toast.tone} onDismiss={() => setToast(null)} />}
      </div>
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
