import manasikaLogo from "../assets/manasika-logo.webp";
import { moods } from "../data/content";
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
  variant?: "primary" | "secondary" | "ghost" | "cosmic";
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
  return (
    <button className="logo" onClick={onClick} aria-label="MANASIKA home">
      <span className="logo-mark" aria-hidden="true">
        <img src={manasikaLogo} alt="" />
      </span>
      <span>
        <b>MANASIKA</b>
        <small>mind · kindness · hope</small>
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
          <b>{m.label}</b>
        </button>
      ))}
    </div>
  );
}

export function Modal({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: React.ReactNode;
}) {
  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={close}>
      <section
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="modal-head">
          <h2>{title}</h2>
          <button className="icon-btn" onClick={close}>
            <Icon name="close" />
          </button>
        </div>
        {children}
      </section>
    </div>
  );
}
