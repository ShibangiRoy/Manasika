import { useCallback, useEffect, useId, useRef, useState } from "react";
import manasikaLogo from "../assets/manasika-logo.webp";
import { moods } from "../data/content";
import { useT } from "../lib/i18n";
import { type IconName } from "../types";
import { Icon } from "./Icon";

export function Button({
  children,
  onClick,
  variant = "primary",
  icon,
  type = "button",
  disabled = false,
}: {
  children: React.ReactNode;
  onClick?: () => void;
  variant?: "primary" | "secondary" | "ghost" | "cosmic" | "danger";
  icon?: IconName;
  type?: "button" | "submit";
  disabled?: boolean;
}) {
  return (
    <button type={type} className={`btn btn-${variant}`} onClick={onClick} disabled={disabled}>
      {children}
      {icon && <Icon name={icon} size={17} />}
    </button>
  );
}

export function Tag({
  children,
  active,
  onClick,
}: {
  children: React.ReactNode;
  active?: boolean;
  onClick?: () => void;
}) {
  return (
    <button type="button" className={`tag ${active ? "tag-active" : ""}`} onClick={onClick}>
      {children}
    </button>
  );
}

export function Kicker({ children }: { children: React.ReactNode }) {
  return (
    <div className="kicker">
      <span />
      <p>{children}</p>
    </div>
  );
}

export function Logo({ onClick }: { onClick: () => void }) {
  const t = useT();
  return (
    <button className="logo" onClick={onClick} aria-label="MANASIKA home">
      <span className="logo-mark" aria-hidden="true">
        <img src={manasikaLogo} alt="" />
      </span>
      <span>
        <b>MANASIKA</b>
        <small>{t("mind · kindness · hope")}</small>
      </span>
    </button>
  );
}

export function PageHeader({
  eyebrow,
  title,
  text,
  action,
}: {
  eyebrow: string;
  title: string;
  text?: string;
  action?: React.ReactNode;
}) {
  return (
    <header className="page-header">
      <div>
        <Kicker>{eyebrow}</Kicker>
        <h1>{title}</h1>
        {text && <p>{text}</p>}
      </div>
      {action}
    </header>
  );
}

export function MoodPicker({
  selectedMood,
  onSelect,
  compact = false,
}: {
  selectedMood: number | null;
  onSelect: (i: number) => void;
  compact?: boolean;
}) {
  const t = useT();
  return (
    <div className={`mood-picker ${compact ? "compact" : ""}`}>
      {moods.map((m, i) => (
        <button
          key={m.label}
          className={`${selectedMood === i ? "selected" : ""} mood-${m.tone}`}
          onClick={() => onSelect(i)}
          aria-pressed={selectedMood === i}
        >
          <span>{m.emoji}</span>
          <b>{t(m.label)}</b>
        </button>
      ))}
    </div>
  );
}

/** Open dialogs, innermost last: only the top one reacts to Escape and Tab. */
const modalStack: HTMLElement[] = [];

const focusableSelector = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Accessible dialog: Escape closes, focus moves in and is trapped, focus returns to the
 * opener on close, the page behind can't scroll, and it animates in and out.
 */
export function Modal({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: React.ReactNode;
}) {
  const dialogRef = useRef<HTMLElement>(null);
  const titleId = useId();
  const [closing, setClosing] = useState(false);
  const t = useT();
  const requestClose = useCallback(() => {
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reduced) close();
    else setClosing(true);
  }, [close]);

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    const dialog = dialogRef.current;
    // Prefer the first field or control in the body over the close button in the header.
    const inBody = focusableSelector.split(",").map((selector) => `.modal-body ${selector.trim()}`).join(", ");
    const first = dialog?.querySelector<HTMLElement>(inBody) ?? dialog?.querySelector<HTMLElement>(focusableSelector);
    (first ?? dialog)?.focus();
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    if (dialog) modalStack.push(dialog);
    const onKey = (event: KeyboardEvent) => {
      if (dialog && modalStack[modalStack.length - 1] !== dialog) return;
      if (event.key === "Escape") {
        event.stopPropagation();
        requestClose();
        return;
      }
      if (event.key !== "Tab" || !dialog) return;
      const items = [...dialog.querySelectorAll<HTMLElement>(focusableSelector)].filter((el) => el.offsetParent !== null);
      if (!items.length) return;
      const firstItem = items[0];
      const lastItem = items[items.length - 1];
      if (event.shiftKey && document.activeElement === firstItem) { event.preventDefault(); lastItem.focus(); }
      else if (!event.shiftKey && document.activeElement === lastItem) { event.preventDefault(); firstItem.focus(); }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      if (dialog) modalStack.splice(modalStack.indexOf(dialog), 1);
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = previousOverflow;
      opener?.focus?.();
    };
  }, [requestClose]);

  return (
    <div className="modal-backdrop" role="presentation" data-state={closing ? "closing" : "open"} onMouseDown={requestClose}>
      <section
        ref={dialogRef}
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        data-state={closing ? "closing" : "open"}
        onMouseDown={(e) => e.stopPropagation()}
        onAnimationEnd={(event) => { if (closing && event.target === event.currentTarget) close(); }}
      >
        <div className="modal-head">
          <h2 id={titleId}>{title}</h2>
          <button className="icon-btn" type="button" aria-label={t("Close")} onClick={requestClose}>
            <Icon name="close" />
          </button>
        </div>
        <div className="modal-body">{children}</div>
      </section>
    </div>
  );
}

/** Shimmering placeholder while content loads. */
export function Skeleton({ lines = 3, height }: { lines?: number; height?: number }) {
  return (
    <div className="skeleton" aria-hidden="true">
      {height
        ? <span className="skeleton-block" style={{ height }} />
        : Array.from({ length: lines }, (_, index) => <span key={index} className="skeleton-line" style={{ width: `${index === lines - 1 ? 60 : 100}%` }} />)}
    </div>
  );
}

/** Friendly "nothing here yet" state with an optional action. */
export function EmptyState({ icon = "spark", title, text, action }: { icon?: IconName; title: string; text?: string; action?: React.ReactNode }) {
  return (
    <div className="empty-state">
      <span className="empty-state-icon" aria-hidden="true"><Icon name={icon} /></span>
      <h3>{title}</h3>
      {text && <p>{text}</p>}
      {action}
    </div>
  );
}

/** Error with a retry button, announced to screen readers. */
export function ErrorState({ title = "Something didn’t load", text, onRetry, retrying = false }: { title?: string; text?: string; onRetry?: () => void; retrying?: boolean }) {
  const t = useT();
  return (
    <div className="error-state" role="alert">
      <h3>{title}</h3>
      {text && <p>{text}</p>}
      {onRetry && <Button variant="secondary" onClick={onRetry} disabled={retrying}>{t(retrying ? "Trying again…" : "Try again")}</Button>}
    </div>
  );
}
