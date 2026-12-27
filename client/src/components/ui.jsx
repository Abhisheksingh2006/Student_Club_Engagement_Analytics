import { useEffect, useRef, useState } from "react";

/* ------------------------------------------------------------------ */
/* Loading skeletons                                                   */
/* ------------------------------------------------------------------ */
export function Skeleton({ className = "", style }) {
  return <div className={`skeleton ${className}`} style={style} aria-hidden />;
}

export function CardGridSkeleton({ count = 6 }) {
  return (
    <div className="grid-cards" aria-hidden>
      {Array.from({ length: count }).map((_, i) => (
        <Skeleton key={i} className="skeleton-card" />
      ))}
    </div>
  );
}

export function PanelSkeleton({ lines = 4 }) {
  return (
    <div aria-hidden>
      <Skeleton className="skeleton-line" style={{ width: "38%", height: 18 }} />
      {Array.from({ length: lines }).map((_, i) => (
        <Skeleton
          key={i}
          className="skeleton-line"
          style={{ width: `${90 - i * 9}%` }}
        />
      ))}
    </div>
  );
}

export function TableSkeleton({ rows = 5, cols = 4 }) {
  return (
    <div aria-hidden>
      {Array.from({ length: rows }).map((_, r) => (
        <div key={r} className="flex" style={{ gap: 14, marginBottom: 12 }}>
          {Array.from({ length: cols }).map((_, c) => (
            <Skeleton
              key={c}
              className="skeleton-line"
              style={{ flex: c === 0 ? 2 : 1, marginBottom: 0 }}
            />
          ))}
        </div>
      ))}
    </div>
  );
}

export function Spinner({ label }) {
  return (
    <div className="empty-state" role="status">
      <span className="spinner" style={{ margin: "0 auto 12px" }} />
      <p style={{ margin: 0 }}>{label || "Loading…"}</p>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Empty state                                                         */
/* ------------------------------------------------------------------ */
export function EmptyState({ icon = "🔎", title, children, action }) {
  return (
    <div className="empty-state">
      <div className="empty-icon" aria-hidden>
        {icon}
      </div>
      <h4>{title}</h4>
      {children && <p>{children}</p>}
      {action}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Confirm modal (replaces window.confirm)                             */
/* ------------------------------------------------------------------ */
export function ConfirmModal({
  open,
  title,
  message,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  danger = false,
  busy = false,
  onConfirm,
  onCancel,
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === "Escape" && !busy) onCancel?.();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, busy, onCancel]);

  if (!open) return null;

  return (
    <div
      className="modal-backdrop"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !busy) onCancel?.();
      }}
    >
      <div className="modal" role="dialog" aria-modal="true" aria-label={title}>
        <h3>{title}</h3>
        <p>{message}</p>
        <div className="modal-actions">
          <button className="btn btn-secondary btn-sm" onClick={onCancel} disabled={busy}>
            {cancelLabel}
          </button>
          <button
            className={`btn btn-sm ${danger ? "btn-danger" : ""}`}
            onClick={onConfirm}
            disabled={busy}
          >
            {busy && <span className="spinner" />}
            {busy ? "Working…" : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Segmented control / tabs                                            */
/* ------------------------------------------------------------------ */
export function Tabs({ value, onChange, options, ariaLabel }) {
  return (
    <div className="tabs" role="tablist" aria-label={ariaLabel}>
      {options.map((o) => (
        <button
          key={o.value}
          role="tab"
          aria-selected={value === o.value}
          className={`tab${value === o.value ? " active" : ""}`}
          onClick={() => onChange(o.value)}
          type="button"
        >
          {o.label}
          {o.count !== undefined && (
            <span style={{ opacity: 0.65, fontWeight: 600 }}> {o.count}</span>
          )}
        </button>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Count-up number                                                     */
/* ------------------------------------------------------------------ */
export function CountUp({ value = 0, duration = 700, decimals = 0, suffix = "" }) {
  const [display, setDisplay] = useState(0);
  const raf = useRef(null);

  useEffect(() => {
    const from = 0;
    const to = Number(value) || 0;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
      setDisplay(to);
      return;
    }
    const start = performance.now();
    const tick = (now) => {
      const p = Math.min((now - start) / duration, 1);
      const eased = 1 - Math.pow(1 - p, 3);
      setDisplay(from + (to - from) * eased);
      if (p < 1) raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf.current);
  }, [value, duration]);

  const text =
    decimals > 0
      ? display.toFixed(decimals)
      : Math.round(display).toLocaleString();

  return (
    <span className="count-up">
      {text}
      {suffix}
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* Search input with icon                                              */
/* ------------------------------------------------------------------ */
export function SearchInput({ value, onChange, placeholder, onSubmit, autoFocus }) {
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit?.(value);
      }}
      style={{ flex: "1 1 240px", minWidth: 200 }}
    >
      <div className="input-wrap">
        <span className="input-icon" aria-hidden>
          🔍
        </span>
        <input
          className="input"
          type="search"
          value={value}
          placeholder={placeholder || "Search…"}
          autoFocus={autoFocus}
          onChange={(e) => onChange(e.target.value)}
          aria-label={placeholder || "Search"}
        />
      </div>
    </form>
  );
}

/* ------------------------------------------------------------------ */
/* Breadcrumb + page header                                            */
/* ------------------------------------------------------------------ */
export function Breadcrumb({ items }) {
  return (
    <nav className="breadcrumb" aria-label="Breadcrumb">
      {items.map((it, i) => (
        <span key={i} style={{ display: "contents" }}>
          {i > 0 && <span aria-hidden>›</span>}
          {it.to ? <a href={it.to}>{it.label}</a> : <span>{it.label}</span>}
        </span>
      ))}
    </nav>
  );
}

export function PageHeader({ title, subtitle, actions, children }) {
  return (
    <div className="page-head">
      <div>
        <h1>{title}</h1>
        {subtitle && <p>{subtitle}</p>}
        {children}
      </div>
      {actions && <div className="flex">{actions}</div>}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Stat card with count-up                                             */
/* ------------------------------------------------------------------ */
export function StatCard({ label, value, sub, icon, tone = "indigo", suffix = "" }) {
  const isNumeric = typeof value === "number";
  return (
    <div className="stat hoverable">
      {icon && (
        <span
          className="stat-icon"
          style={
            tone === "green"
              ? { background: "var(--green-soft)" }
              : tone === "amber"
              ? { background: "var(--amber-soft)" }
              : tone === "red"
              ? { background: "var(--red-soft)" }
              : tone === "blue"
              ? { background: "var(--blue-soft)" }
              : undefined
          }
          aria-hidden
        >
          {icon}
        </span>
      )}
      <p className="stat-label">{label}</p>
      <p className="stat-value">
        {isNumeric ? <CountUp value={value} suffix={suffix} /> : <>{value}{suffix}</>}
      </p>
      {sub && <p className="stat-sub">{sub}</p>}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Status → badge tone mapping                                         */
/* ------------------------------------------------------------------ */
export function toneForStatus(status) {
  switch (status) {
    case "active":
    case "upcoming":
    case "present":
    case "registered":
      return "badge-green";
    case "ongoing":
    case "registered-":
      return "badge-blue";
    case "completed":
    case "attended":
      return "badge-indigo";
    case "cancelled":
    case "absent":
    case "inactive":
      return "badge-red";
    case "pending":
    case "waitlist":
      return "badge-amber";
    default:
      return "badge-gray";
  }
}

export function StatusBadge({ status, children }) {
  if (!status && !children) return null;
  return <span className={`badge ${toneForStatus(status)}`}>{children || status}</span>;
}

/* ------------------------------------------------------------------ */
/* Star rating (interactive or read-only)                              */
/* ------------------------------------------------------------------ */
export function Stars({ value = 0, onChange, size, readOnly }) {
  const interactive = typeof onChange === "function" && !readOnly;
  return (
    <span className="stars" role={interactive ? "radiogroup" : "img"} aria-label={`${value} of 5 stars`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          className={`star${n <= value ? " on" : ""}${interactive ? "" : " readonly"}`}
          style={size ? { fontSize: size } : undefined}
          disabled={!interactive}
          onClick={() => interactive && onChange(n)}
          aria-label={`${n} star${n > 1 ? "s" : ""}`}
          tabIndex={interactive ? 0 : -1}
        >
          ★
        </button>
      ))}
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* Animated ring gauge                                                 */
/* ------------------------------------------------------------------ */
export function RingGauge({ value = 0, label = "/ 100", size = 132 }) {
  const v = Math.max(0, Math.min(100, value));
  const color = v >= 70 ? "var(--green)" : v >= 40 ? "#f59e0b" : "var(--red)";
  const [shown, setShown] = useState(0);
  useEffect(() => {
    const t = window.setTimeout(() => setShown(v), 60);
    return () => window.clearTimeout(t);
  }, [v]);
  return (
    <div
      className="ring"
      style={{
        width: size,
        height: size,
        "--ring-value": shown,
        "--ring-color": color,
      }}
      role="img"
      aria-label={`Score ${v} out of 100`}
    >
      <div className="ring-inner">
        <b>
          <CountUp value={v} />
        </b>
        <span>{label}</span>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Initials avatar                                                     */
/* ------------------------------------------------------------------ */
export function Avatar({ name = "?", size }) {
  const initials = String(name)
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("");
  return (
    <span className={`avatar${size === "lg" ? " avatar-lg" : size === "sm" ? " avatar-sm" : ""}`}>
      {initials || "?"}
    </span>
  );
}
