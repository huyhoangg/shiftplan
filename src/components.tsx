import { useEffect, useId, useRef, type ReactNode } from "react";
import { X, AlertTriangle, Plus, type LucideIcon } from "lucide-react";
import { number } from "./types";

export function Avatar({
  name,
  index = 0,
  small = false,
}: {
  name: string;
  index?: number;
  small?: boolean;
}) {
  return (
    <span
      aria-hidden="true"
      className={`avatar avatar-${index % 6} ${small ? "avatar-small" : ""}`}
    >
      {name
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((part) => part[0])
        .join("")}
    </span>
  );
}

export function Modal({
  title,
  description,
  children,
  onClose,
  fallbackFocusId,
}: {
  title: string;
  description?: string;
  children: ReactNode;
  onClose: () => void;
  fallbackFocusId?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const dialog = ref.current!;
    const origin = document.activeElement;
    dialog.showModal();
    return () => {
      dialog.close();
      const replacement =
        origin instanceof HTMLElement && origin.id
          ? document.getElementById(origin.id)
          : null;
      const fallback = fallbackFocusId
        ? document.getElementById(fallbackFocusId)
        : null;
      const target =
        origin instanceof HTMLElement && origin.isConnected
          ? origin
          : replacement || fallback;
      if (target instanceof HTMLElement) target.focus();
    };
  }, [fallbackFocusId]);
  return (
    <dialog
      ref={ref}
      className="modal"
      aria-labelledby={id}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
    >
      <div className="modal-heading">
        <div>
          <h2 id={id}>{title}</h2>
          {description && <p>{description}</p>}
        </div>
        <button
          type="button"
          className="icon-button"
          onClick={onClose}
          aria-label="Close dialog"
        >
          <X size={20} />
        </button>
      </div>
      {children}
    </dialog>
  );
}

export function Empty({
  icon: Icon = Plus,
  title,
  description,
  action,
}: {
  icon?: LucideIcon;
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="empty">
      <div className="empty-icon">
        <Icon size={28} />
      </div>
      <h3>{title}</h3>
      <p>{description}</p>
      {action}
    </div>
  );
}

export function ErrorMessage({ message }: { message: string }) {
  return (
    <div className="form-error" role="alert">
      <AlertTriangle size={18} />
      <span>{message}</span>
    </div>
  );
}

export function Stat({
  label,
  value,
  note,
  icon: Icon,
  tone = "violet",
}: {
  label: string;
  value: string;
  note: string;
  icon: LucideIcon;
  tone?: string;
}) {
  return (
    <div className="stat" role="group" aria-label={label}>
      <div className="stat-top">
        <span>{label}</span>
        <span className={`stat-icon ${tone}`}>
          <Icon size={19} />
        </span>
      </div>
      <strong>{value}</strong>
      <span className="stat-note">{note}</span>
    </div>
  );
}

export function HoursBar({
  hours,
  max,
  compact = false,
}: {
  hours: number;
  max: number;
  compact?: boolean;
}) {
  return (
    <div className={`hours-meter ${compact ? "compact" : ""}`}>
      <div className="hours-label">
        <span>
          <b>{number(hours)}</b> / {number(max)}h
        </span>
        <span>{max ? Math.round((hours / max) * 100) : 0}%</span>
      </div>
      <div className="progress">
        <span
          style={{ width: `${Math.min(max ? (hours / max) * 100 : 0, 100)}%` }}
        />
      </div>
    </div>
  );
}
