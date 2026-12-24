import { useEffect, useState } from "react";
import "./App.css";

type HealthResponse = {
  status: string;
  application: string;
  environment: string;
  timestamp?: string;
  database?: {
    connected: boolean;
    smokeRowFound: boolean;
    coreSchemaReady?: boolean;
  };
};

type ModuleInfo = {
  id: string;
  name: string;
  description: string;
  status: "active" | "planned";
};

type ModuleId = "dashboard" | "catalog" | "orders" | "customers" | "settings";
type ThemeMode = "light" | "dark" | "system";
type ResolvedTheme = "light" | "dark";

const THEME_KEY = "mio-mio-crm-theme";

const MODULES: ModuleInfo[] = [
  { id: "dashboard", name: "Inicio", description: "Resumen general y estado del sistema.", status: "active" },
  { id: "catalog", name: "Catálogo", description: "Consulta y gestión de productos cuando el módulo esté habilitado.", status: "planned" },
  { id: "orders", name: "Pedidos", description: "Registro manual de pedidos recibidos por WhatsApp (MVP-A).", status: "planned" },
  { id: "customers", name: "Clientes", description: "Directorio de clientes para seguimiento comercial.", status: "planned" },
  { id: "settings", name: "Configuración", description: "Usuarios, roles y ajustes del sistema.", status: "planned" },
];

const NAV_ITEMS: { id: ModuleId; label: string; icon: string }[] = [
  { id: "dashboard", label: "Inicio", icon: "home" },
  { id: "catalog", label: "Catálogo", icon: "catalog" },
  { id: "orders", label: "Pedidos", icon: "orders" },
  { id: "customers", label: "Clientes", icon: "customers" },
  { id: "settings", label: "Configuración", icon: "settings" },
];

const THEME_OPTIONS: { value: ThemeMode; label: string; description: string; icon: string }[] = [
  { value: "light", label: "Claro", description: "Paleta cálida y luminosa para trabajar con luz natural.", icon: "sun" },
  { value: "dark", label: "Oscuro", description: "Paleta suave de bajo contraste para entornos con poca luz.", icon: "moon" },
  { value: "system", label: "Automático", description: "Sigue la preferencia de apariencia de tu dispositivo.", icon: "monitor" },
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

function Icon({ name, size = 20 }: { name: string; size?: number }) {
  const common = {
    width: size,
    height: size,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.6,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true as const,
    focusable: "false" as const,
  };
  switch (name) {
    case "home":
      return (<svg {...common}><path d="M3 10.5 12 3l9 7.5" /><path d="M5.5 9.8V21h13V9.8" /></svg>);
    case "catalog":
      return (<svg {...common}><path d="M7 7h.01M7 12h.01M7 17h.01" /><path d="M10 7h7M10 12h7M10 17h7" /><rect x="3.5" y="4" width="17" height="16" rx="2" /></svg>);
    case "orders":
      return (<svg {...common}><path d="M6 7V5.5A1.5 1.5 0 0 1 7.5 4h9A1.5 1.5 0 0 1 18 5.5V19l-3-2-3 2-3-2-3 2V7Z" /><path d="M9 8.5h6M9 12h4" /></svg>);
    case "customers":
      return (<svg {...common}><path d="M16.5 19v-1a3.5 3.5 0 0 0-3.5-3.5h-6A3.5 3.5 0 0 0 3.5 18v1" /><circle cx="10" cy="8" r="3.25" /><path d="M20.5 19v-.8a3 3 0 0 0-2.2-2.9" /><path d="M14.5 4.9a3.25 3.25 0 0 1 0 6.2" /></svg>);
    case "settings":
      return (<svg {...common}><circle cx="12" cy="12" r="3" /><path d="M19 12a7 7 0 0 0-.1-1l2.1-1.6-1.8-3.1-2.5 1a7 7 0 0 0-1.7-1l-.4-2.6h-3.6l-.4 2.6a7 7 0 0 0-1.7 1l-2.5-1-1.8 3.1L5.1 11a7 7 0 0 0 0 2l-2.1 1.6 1.8 3.1 2.5-1c.5.4 1.1.8 1.7 1l.4 2.6h3.6l.4-2.6c.6-.2 1.2-.6 1.7-1l2.5 1 1.8-3.1L18.9 13c.1-.3.1-.7.1-1Z" /></svg>);
    case "menu":
      return (<svg {...common}><path d="M4 7h16M4 12h16M4 17h16" /></svg>);
    case "close":
      return (<svg {...common}><path d="M6 6l12 12M18 6 6 18" /></svg>);
    case "check":
      return (<svg {...common}><circle cx="12" cy="12" r="8" /><path d="m9 12 2 2 4-5" /></svg>);
    case "alert":
      return (<svg {...common}><circle cx="12" cy="12" r="8" /><path d="M12 7v5l3 2" /></svg>);
    case "arrow":
      return (<svg {...common}><path d="M5 12h14M13 6l6 6-6 6" /></svg>);
    case "sun":
      return (<svg {...common}><circle cx="12" cy="12" r="4" /><path d="M12 2.5v2.2M12 19.3v2.2M4.2 4.2l1.6 1.6M18.2 18.2l1.6 1.6M2.5 12h2.2M19.3 12h2.2M4.2 19.8l1.6-1.6M18.2 5.8l1.6-1.6" /></svg>);
    case "moon":
      return (<svg {...common}><path d="M20 14.5A8.5 8.5 0 1 1 9.5 4a6.5 6.5 0 1 0 10.5 10.5Z" /></svg>);
    case "monitor":
      return (<svg {...common}><rect x="3" y="4" width="18" height="12" rx="2" /><path d="M8 20h8M12 16v4" /></svg>);
    default:
      return (<svg {...common}><circle cx="12" cy="12" r="8" /></svg>);
  }
}

function formatTimestamp(ts?: string) {
  if (!ts) return "—";
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString("es-BO", { dateStyle: "medium", timeStyle: "short" });
}

function StatusBadge({ status }: { status: "ok" | "error" | "loading" }) {
  const label = status === "ok" ? "Conectada" : status === "error" ? "Sin conexión" : "Comprobando";
  return (
    <span className={`status-badge status-badge--${status}`}>
      <span className="status-badge__dot" aria-hidden="true" />
      {label}
    </span>
  );
}

function ThemeSelector({
  value,
  resolved,
  onChange,
  compact = false,
}: {
  value: ThemeMode;
  resolved: ResolvedTheme;
  onChange: (mode: ThemeMode) => void;
  compact?: boolean;
}) {
  return (
    <div className={`theme-selector ${compact ? "theme-selector--compact" : ""}`}>
      <div className="theme-selector__header">
        <div>
          <p className="theme-selector__title">Apariencia</p>
          {!compact && (
            <p className="theme-selector__hint">
              Elige cómo se ve el panel. “Automático” sigue la preferencia de tu dispositivo.
            </p>
          )}
        </div>
        {!compact && (
          <span className="theme-selector__current">
            Actual: {resolved === "dark" ? "oscuro" : "claro"}
            {value === "system" ? " (automático)" : ""}
          </span>
        )}
      </div>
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
              <span className="theme-option__icon" aria-hidden="true"><Icon name={opt.icon} size={18} /></span>
              <span className="theme-option__label">{opt.label}</span>
            </label>
          );
        })}
      </div>
    </div>
  );
}

function ModulePlaceholder({ module }: { module: ModuleInfo }) {
  return (
    <div className="placeholder">
      <p className="eyebrow">Módulo</p>
      <h2 className="placeholder__title">{module.name}</h2>
      <p className="placeholder__desc">{module.description}</p>
      <div className="placeholder__card">
        <div className="placeholder__icon" aria-hidden="true">
          <Icon name={module.id === "settings" ? "settings" : module.id} />
        </div>
        <div>
          <p className="placeholder__card-title">Este módulo estará disponible próximamente</p>
          <p className="placeholder__card-text">
            Forma parte del plan de desarrollo del CRM. Aún no se han cargado datos ni se han
            habilitado operaciones en esta sección.
          </p>
        </div>
      </div>
    </div>
  );
}

function SettingsView({
  themeMode,
  resolvedTheme,
  onThemeChange,
}: {
  themeMode: ThemeMode;
  resolvedTheme: ResolvedTheme;
  onThemeChange: (mode: ThemeMode) => void;
}) {
  return (
    <div className="settings">
      <div className="page-header">
        <div>
          <p className="eyebrow">Sistema</p>
          <h2 className="page-title">Configuración</h2>
          <p className="page-lead">
            Ajustes generales del panel. Las opciones de usuarios, roles y permisos se habilitarán
            en etapas posteriores.
          </p>
        </div>
      </div>

      <div className="settings-grid">
        <section className="card panel" aria-labelledby="appearance-title">
          <div className="panel__header">
            <div>
              <p className="eyebrow">Apariencia</p>
              <h3 className="panel__title" id="appearance-title">Tema visual</h3>
              <p className="panel__subtitle">
                Personaliza la apariencia del panel. La preferencia se guarda en este dispositivo.
              </p>
            </div>
          </div>
          <div className="panel__body">
            <ThemeSelector value={themeMode} resolved={resolvedTheme} onChange={onThemeChange} />

            <div className="theme-previews" aria-hidden="true">
              {THEME_OPTIONS.map((opt) => (
                <div key={opt.value} className={`theme-preview theme-preview--${opt.value} ${themeMode === opt.value ? "theme-preview--active" : ""}`}>
                  <div className="theme-preview__chrome">
                    <span />
                    <span />
                    <span />
                  </div>
                  <div className="theme-preview__body">
                    <div className="theme-preview__sidebar" />
                    <div className="theme-preview__content">
                      <div className="theme-preview__line theme-preview__line--title" />
                      <div className="theme-preview__line" />
                      <div className="theme-preview__card" />
                    </div>
                  </div>
                  <span className="theme-preview__label">{opt.label}</span>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="card panel" aria-labelledby="account-title">
          <div className="panel__header">
            <div>
              <p className="eyebrow">Cuenta y acceso</p>
              <h3 className="panel__title" id="account-title">Usuarios y permisos</h3>
              <p className="panel__subtitle">
                Estas opciones se habilitarán cuando el módulo de seguridad esté implementado.
              </p>
            </div>
          </div>
          <div className="panel__body">
            <ul className="setting-list">
              <li className="setting-row">
                <div className="setting-row__info">
                  <span className="setting-row__label">Gestión de usuarios</span>
                  <span className="setting-row__desc">Crear y administrar cuentas del personal.</span>
                </div>
                <span className="pill pill--planned">Planificado</span>
              </li>
              <li className="setting-row">
                <div className="setting-row__info">
                  <span className="setting-row__label">Roles y permisos</span>
                  <span className="setting-row__desc">Controlar el acceso por módulo y acción.</span>
                </div>
                <span className="pill pill--planned">Planificado</span>
              </li>
              <li className="setting-row">
                <div className="setting-row__info">
                  <span className="setting-row__label">Autenticación y MFA</span>
                  <span className="setting-row__desc">Inicio de sesión seguro y verificación adicional.</span>
                </div>
                <span className="pill pill--planned">Planificado</span>
              </li>
            </ul>
            <p className="setting-note">
              Nota: no se configuran credenciales ni servicios externos desde esta pantalla.
            </p>
          </div>
        </section>
      </div>
    </div>
  );
}
function Dashboard({
  health,
  healthError,
  modules,
  apiSource,
  onNavigate,
}: {
  health: HealthResponse | null;
  healthError: string;
  modules: ModuleInfo[];
  apiSource: "api" | "local";
  onNavigate: (id: ModuleId) => void;
}) {
  const apiStatus: "ok" | "error" | "loading" = health ? "ok" : healthError ? "error" : "loading";

  return (
    <div className="dashboard">
      <div className="page-header">
        <div>
          <p className="eyebrow">Panel administrativo</p>
          <h2 className="page-title">Inicio</h2>
          <p className="page-lead">
            Vista general del sistema. Desde aquí podrás acceder a los módulos del CRM a medida que
            se habiliten.
          </p>
        </div>
      </div>

      <div className="stats-grid">
        <article className="card stat-card">
          <div className="stat-card__top">
            <span className="stat-card__label">Estado de la API</span>
            <StatusBadge status={apiStatus} />
          </div>
          <p className="stat-card__value">
            {health ? "Operativa" : healthError ? "No disponible" : "Verificando..."}
          </p>
          <p className="stat-card__meta">
            {health
              ? `Entorno: ${health.environment}`
              : healthError
                ? "No se pudo contactar al servidor."
                : "Comprobando conexión con /api/health."}
          </p>
        </article>

        <article className="card stat-card">
          <div className="stat-card__top">
            <span className="stat-card__label">Módulos del sistema</span>
          </div>
          <p className="stat-card__value">{modules.filter((m) => m.status === "active").length} de {modules.length}</p>
          <p className="stat-card__meta">Módulos activos en esta versión.</p>
        </article>

        <article className="card stat-card">
          <div className="stat-card__top">
            <span className="stat-card__label">Datos de negocio</span>
          </div>
          <p className="stat-card__value">Sin datos</p>
          <p className="stat-card__meta">
            No hay clientes, pedidos ni ventas cargados. Los datos aparecerán cuando se habiliten los
            módulos correspondientes.
          </p>
        </article>
      </div>

      <div className="content-grid">
        <section className="card panel" aria-labelledby="system-status-title">
          <div className="panel__header">
            <div>
              <p className="eyebrow">Sistema</p>
              <h3 className="panel__title" id="system-status-title">Estado de conexión</h3>
            </div>
          </div>
          <div className="panel__body">
            <dl className="detail-list">
              <div className="detail-list__row">
                <dt>Aplicación</dt>
                <dd>{health?.application ?? "MÍO MÍO CRM API"}</dd>
              </div>
              <div className="detail-list__row">
                <dt>Estado</dt>
                <dd>
                  {health ? (
                    <span className="inline-status inline-status--ok">
                      <Icon name="check" size={16} />
                      <span>{health.status === "ok" ? "Correcto" : health.status}</span>
                    </span>
                  ) : healthError ? (
                    <span className="inline-status inline-status--error">
                      <Icon name="alert" size={16} />
                      <span>Error de conexión</span>
                    </span>
                  ) : (
                    <span className="inline-status inline-status--muted">Comprobando...</span>
                  )}
                </dd>
              </div>
              <div className="detail-list__row">
                <dt>Entorno</dt>
                <dd className="value-capitalize">{health?.environment ?? "—"}</dd>
              </div>
              <div className="detail-list__row">
                <dt>Última comprobación</dt>
                <dd>{formatTimestamp(health?.timestamp)}</dd>
              </div>
              <div className="detail-list__row">
                <dt>Origen de módulos</dt>
                <dd>{apiSource === "api" ? "API" : "Configuración local"}</dd>
              </div>
            </dl>
            {healthError && (
              <p className="notice notice--error" role="status">
                <span className="notice__icon" aria-hidden="true"><Icon name="alert" size={16} /></span>
                <span>
                  No se pudo obtener el estado de la API. Verifica que el servidor esté en ejecución.
                  <span className="notice__detail">Detalle: {healthError}</span>
                </span>
              </p>
            )}
          </div>
        </section>

        <section className="card panel" aria-labelledby="modules-title">
          <div className="panel__header">
            <div>
              <p className="eyebrow">Módulos</p>
              <h3 className="panel__title" id="modules-title">Accesos del CRM</h3>
            </div>
          </div>
          <div className="panel__body panel__body--flush">
            <ul className="module-list">
              {modules.map((mod) => (
                <li key={mod.id} className="module-list__item">
                  <button type="button" className="module-list__button" onClick={() => onNavigate(mod.id as ModuleId)}>
                    <span className="module-list__icon" aria-hidden="true">
                      <Icon name={mod.id} />
                    </span>
                    <span className="module-list__content">
                      <span className="module-list__name">{mod.name}</span>
                      <span className="module-list__desc">{mod.description}</span>
                    </span>
                    <span className="module-list__meta">
                      <span className={`pill pill--${mod.status}`}>
                        {mod.status === "active" ? "Activo" : "Planificado"}
                      </span>
                      <span className="module-list__arrow" aria-hidden="true">
                        <Icon name="arrow" size={16} />
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </section>
      </div>

      <p className="footnote">MÍO MÍO CRM — MVP en construcción. Este panel no muestra datos ficticios de negocio.</p>
    </div>
  );
}

export default function App() {
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [healthError, setHealthError] = useState("");
  const [modules, setModules] = useState<ModuleInfo[]>(MODULES);
  const [apiSource, setApiSource] = useState<"api" | "local">("local");
  const [activeModule, setActiveModule] = useState<ModuleId>("dashboard");
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [themeMode, setThemeMode] = useState<ThemeMode>(() => getStoredTheme());
  const [systemTheme, setSystemTheme] = useState<ResolvedTheme>(() => getSystemTheme());
  const resolvedTheme: ResolvedTheme = themeMode === "system" ? systemTheme : themeMode;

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

  // Apply theme on mount / when values change (no setState inside effect)
  useEffect(() => {
    applyTheme(themeMode, resolvedTheme);
  }, [themeMode, resolvedTheme]);

  // Listen for system changes when in "system" mode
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

  // Close mobile nav on Escape
  useEffect(() => {
    if (!mobileNavOpen) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setMobileNavOpen(false);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mobileNavOpen]);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const [healthRes, modulesRes] = await Promise.all([fetch("/api/health"), fetch("/api/modules")]);
        if (!healthRes.ok) throw new Error(`HTTP ${healthRes.status}`);
        const healthData = (await healthRes.json()) as HealthResponse;
        if (cancelled) return;
        setHealth(healthData);
        setHealthError("");

        if (modulesRes.ok) {
          const modulesData = (await modulesRes.json()) as { modules?: ModuleInfo[] };
          if (!cancelled && Array.isArray(modulesData.modules) && modulesData.modules.length > 0) {
            setModules(modulesData.modules);
            setApiSource("api");
          }
        }
      } catch (err) {
        if (cancelled) return;
        const message = err instanceof Error ? err.message : "Error desconocido";
        setHealthError(message);
      }
    }
    load();
    return () => { cancelled = true; };
  }, []);

  const active = modules.find((m) => m.id === activeModule) ?? MODULES[0];
  const pageTitle = active.name;

  function handleNavigate(id: ModuleId) {
    setActiveModule(id);
    setMobileNavOpen(false);
  }

  return (
    <div className="app">
      <a className="skip-link" href="#main-content">Saltar al contenido</a>

      <aside className={`sidebar ${mobileNavOpen ? "sidebar--open" : ""}`}>
        <div className="sidebar__inner">
          <div className="sidebar__brand">
            <div className="brand-mark" aria-hidden="true">
              <span className="brand-mark__dot" />
            </div>
            <div className="brand-text">
              <span className="brand-name">MÍO MÍO</span>
              <span className="brand-sub">CRM</span>
            </div>
          </div>

          <div className="sidebar__section">
            <p className="sidebar__section-label">Gestión</p>
            <nav className="nav" id="sidebar-nav" aria-label="Módulos del CRM">
              <ul className="nav__list">
                {NAV_ITEMS.map((item) => (
                  <li key={item.id}>
                    <button
                      type="button"
                      className={`nav__item ${activeModule === item.id ? "nav__item--active" : ""}`}
                      onClick={() => handleNavigate(item.id)}
                      aria-current={activeModule === item.id ? "page" : undefined}
                    >
                      <span className="nav__icon" aria-hidden="true"><Icon name={item.icon} /></span>
                      <span className="nav__label">{item.label}</span>
                      {item.id !== "dashboard" && item.id !== "settings" && (
                        <span className="nav__tag">Pronto</span>
                      )}
                    </button>
                  </li>
                ))}
              </ul>
            </nav>
          </div>

          <div className="sidebar__footer">
            <div className="sidebar__theme-compact">
              <p className="sidebar__section-label">Apariencia</p>
              <ThemeSelector value={themeMode} resolved={resolvedTheme} onChange={handleThemeChange} compact />
            </div>
            <div className="sidebar__env">
              <span className="sidebar__env-label">Entorno</span>
              <span className="sidebar__env-value">{health?.environment ?? "development"}</span>
            </div>
            <p className="sidebar__version">Versión inicial</p>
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
              <span className="topbar__breadcrumb-current">{pageTitle}</span>
            </div>
          </div>
          <div className="topbar__right">
            <span className="topbar__env-pill">
              <span className={`topbar__env-dot topbar__env-dot--${health ? "ok" : healthError ? "error" : "loading"}`} aria-hidden="true" />
              <span className="topbar__env-text">
                {health ? "API conectada" : healthError ? "API sin conexión" : "Conectando..."}
              </span>
            </span>
          </div>
        </header>

        <main id="main-content" className="content" tabIndex={-1}>
          {activeModule === "dashboard" ? (
            <Dashboard
              health={health}
              healthError={healthError}
              modules={modules}
              apiSource={apiSource}
              onNavigate={handleNavigate}
            />
          ) : activeModule === "settings" ? (
            <SettingsView themeMode={themeMode} resolvedTheme={resolvedTheme} onThemeChange={handleThemeChange} />
          ) : (
            <ModulePlaceholder module={active} />
          )}
        </main>
      </div>
    </div>
  );
}
