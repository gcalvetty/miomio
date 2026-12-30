import type { ReactNode } from "react";
import { statusLabel, statusTone } from "./format";
import type { Tone } from "./format";

export function Icon({ name, size = 20 }: { name: string; size?: number }) {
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
    case "cash":
      return (<svg {...common}><rect x="3" y="6" width="18" height="12" rx="2" /><circle cx="12" cy="12" r="2.5" /><path d="M6 9.5h.01M18 14.5h.01" /></svg>);
    case "reports":
      return (<svg {...common}><path d="M4 20V4" /><path d="M4 20h16" /><path d="M8 16v-4M12 16V8M16 16v-6" /></svg>);
    case "club":
      return (<svg {...common}><path d="M12 3.5 14.7 9l6 .9-4.4 4.2 1 6-5.3-2.8L6.7 20l1-6L3.3 9.9l6-.9L12 3.5Z" /></svg>);
    case "notifications":
      return (<svg {...common}><path d="M6 9a6 6 0 0 1 12 0c0 5 2 6 2 6H4s2-1 2-6Z" /><path d="M10 19a2 2 0 0 0 4 0" /></svg>);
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
    case "back":
      return (<svg {...common}><path d="M19 12H5M11 6l-6 6 6 6" /></svg>);
    case "sun":
      return (<svg {...common}><circle cx="12" cy="12" r="4" /><path d="M12 2.5v2.2M12 19.3v2.2M4.2 4.2l1.6 1.6M18.2 18.2l1.6 1.6M2.5 12h2.2M19.3 12h2.2M4.2 19.8l1.6-1.6M18.2 5.8l1.6-1.6" /></svg>);
    case "moon":
      return (<svg {...common}><path d="M20 14.5A8.5 8.5 0 1 1 9.5 4a6.5 6.5 0 1 0 10.5 10.5Z" /></svg>);
    case "monitor":
      return (<svg {...common}><rect x="3" y="4" width="18" height="12" rx="2" /><path d="M8 20h8M12 16v4" /></svg>);
    case "logout":
      return (<svg {...common}><path d="M10 4H5v16h5" /><path d="M15 8l4 4-4 4M19 12H9" /></svg>);
    case "key":
      return (<svg {...common}><circle cx="8" cy="15" r="4" /><path d="m11 12 8-8M16 7l2 2M19 4l2 2" /></svg>);
    case "plus":
      return (<svg {...common}><path d="M12 5v14M5 12h14" /></svg>);
    case "search":
      return (<svg {...common}><circle cx="11" cy="11" r="6.5" /><path d="m16 16 4.5 4.5" /></svg>);
    case "users":
      return (<svg {...common}><circle cx="9" cy="8" r="3.2" /><path d="M3 19v-.8A4.2 4.2 0 0 1 7.2 14h3.6A4.2 4.2 0 0 1 15 18.2v.8" /><path d="M16 5.2a3.2 3.2 0 0 1 0 5.8M17 14a4.2 4.2 0 0 1 4 4.2v.8" /></svg>);
    case "audit":
      return (<svg {...common}><path d="M7 4h10v16H7z" /><path d="M10 8h4M10 12h4M10 16h2" /></svg>);
    case "portal":
      return (<svg {...common}><circle cx="12" cy="12" r="8.5" /><path d="M3.5 12h17M12 3.5c2.5 2.6 3.5 5.3 3.5 8.5s-1 5.9-3.5 8.5c-2.5-2.6-3.5-5.3-3.5-8.5s1-5.9 3.5-8.5Z" /></svg>);
    default:
      return (<svg {...common}><circle cx="12" cy="12" r="8" /></svg>);
  }
}

export function Badge({ tone = "neutral", children }: { tone?: Tone; children: ReactNode }) {
  return <span className={`badge badge--${tone}`}>{children}</span>;
}

export function StatusBadge({ status }: { status?: string | null }) {
  if (!status) return <span className="muted">—</span>;
  return <Badge tone={statusTone(status)}>{statusLabel(status)}</Badge>;
}

export function PageHeader({
  eyebrow,
  title,
  lead,
  actions,
}: {
  eyebrow?: string;
  title: string;
  lead?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="page-header page-header--row">
      <div>
        {eyebrow && <p className="eyebrow">{eyebrow}</p>}
        <h2 className="page-title">{title}</h2>
        {lead && <p className="page-lead">{lead}</p>}
      </div>
      {actions && <div className="page-header__actions">{actions}</div>}
    </div>
  );
}

export function Panel({
  title,
  subtitle,
  eyebrow,
  actions,
  children,
  className = "",
}: {
  title?: string;
  subtitle?: string;
  eyebrow?: string;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`card panel ${className}`}>
      {(title || actions) && (
        <div className="panel__header panel__header--row">
          <div>
            {eyebrow && <p className="eyebrow">{eyebrow}</p>}
            {title && <h3 className="panel__title">{title}</h3>}
            {subtitle && <p className="panel__subtitle">{subtitle}</p>}
          </div>
          {actions && <div className="panel__actions">{actions}</div>}
        </div>
      )}
      <div className="panel__body">{children}</div>
    </section>
  );
}

export function EmptyState({ title, text }: { title: string; text?: string }) {
  return (
    <div className="empty-state">
      <p className="empty-state__title">{title}</p>
      {text && <p className="empty-state__text">{text}</p>}
    </div>
  );
}

export function ErrorBanner({ message }: { message: string }) {
  if (!message) return null;
  return (
    <p className="notice notice--error" role="alert">
      <span className="notice__icon" aria-hidden="true"><Icon name="alert" size={16} /></span>
      <span>{message}</span>
    </p>
  );
}

export function Spinner({ label = "Cargando..." }: { label?: string }) {
  return (
    <div className="spinner" role="status" aria-live="polite">
      <span className="spinner__dot" aria-hidden="true" />
      <span>{label}</span>
    </div>
  );
}

export function Toast({
  message,
  tone = "success",
  onDismiss,
}: {
  message: string;
  tone?: Tone;
  onDismiss: () => void;
}) {
  return (
    <div className={`toast toast--${tone}`} role="status" aria-live="polite">
      <span className="toast__icon" aria-hidden="true">
        <Icon name={tone === "danger" ? "alert" : "check"} size={16} />
      </span>
      <span className="toast__text">{message}</span>
      <button type="button" className="toast__close" aria-label="Cerrar aviso" onClick={onDismiss}>
        <Icon name="close" size={14} />
      </button>
    </div>
  );
}

export function FormError({ message }: { message: string }) {
  if (!message) return null;
  return <p className="form-error" role="alert">{message}</p>;
}

export function FormSuccess({ message }: { message: string }) {
  if (!message) return null;
  return <p className="form-success" role="status">{message}</p>;
}
