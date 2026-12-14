import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { translate } from "../lib/i18n";
import { Icon } from "./Icon";
import { Button, Modal } from "./ui";

type Tone = "success" | "info" | "error";
type ToastAction = { label: string; onClick: () => void };
type ToastInput = { message: string; tone?: Tone; action?: ToastAction; duration?: number };
type Toast = Required<Omit<ToastInput, "action">> & { id: number; action?: ToastAction; leaving: boolean };
type ConfirmInput = { title: string; message: string; confirmLabel?: string; cancelLabel?: string; danger?: boolean };
type ConfirmRequest = ConfirmInput & { resolve: (value: boolean) => void };

const FeedbackContext = createContext<{ toast: (input: ToastInput) => void; confirm: (input: ConfirmInput) => Promise<boolean> } | null>(null);

/** App-wide toasts and confirm dialogs. Replaces window.alert / window.confirm. */
export function FeedbackProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [confirmRequest, setConfirmRequest] = useState<ConfirmRequest | null>(null);
  const nextId = useRef(1);

  const dismiss = useCallback((id: number) => {
    setToasts((items) => items.map((item) => (item.id === id ? { ...item, leaving: true } : item)));
    window.setTimeout(() => setToasts((items) => items.filter((item) => item.id !== id)), 220);
  }, []);

  const toast = useCallback((input: ToastInput) => {
    const id = nextId.current++;
    const item: Toast = { id, message: input.message, tone: input.tone ?? "success", action: input.action, duration: input.duration ?? (input.action ? 7000 : 4500), leaving: false };
    setToasts((items) => [...items.slice(-3), item]);
  }, []);

  const confirm = useCallback((input: ConfirmInput) => new Promise<boolean>((resolve) => setConfirmRequest({ ...input, resolve })), []);
  const answer = (value: boolean) => {
    confirmRequest?.resolve(value);
    setConfirmRequest(null);
  };

  const value = useMemo(() => ({ toast, confirm }), [toast, confirm]);
  return (
    <FeedbackContext.Provider value={value}>
      {children}
      <div className="toast-region" role="region" aria-label={translate("Notifications")}>
        {toasts.map((item) => <ToastItem key={item.id} item={item} dismiss={dismiss} />)}
      </div>
      {confirmRequest && (
        <Modal title={confirmRequest.title} close={() => answer(false)}>
          <p className="confirm-message">{confirmRequest.message}</p>
          <div className="modal-actions">
            <Button variant="ghost" onClick={() => answer(false)}>{confirmRequest.cancelLabel ?? translate("Cancel")}</Button>
            <Button variant={confirmRequest.danger ? "danger" : "primary"} onClick={() => answer(true)}>{confirmRequest.confirmLabel ?? translate("Confirm")}</Button>
          </div>
        </Modal>
      )}
    </FeedbackContext.Provider>
  );
}

function ToastItem({ item, dismiss }: { item: Toast; dismiss: (id: number) => void }) {
  const [paused, setPaused] = useState(false);
  useEffect(() => {
    if (paused || item.leaving) return;
    const timer = window.setTimeout(() => dismiss(item.id), item.duration);
    return () => window.clearTimeout(timer);
  }, [paused, item, dismiss]);
  const icon = item.tone === "error" ? "close" : item.tone === "info" ? "spark" : "check";
  return (
    <div
      className={`toast toast-${item.tone}`}
      data-state={item.leaving ? "leaving" : "open"}
      role={item.tone === "error" ? "alert" : "status"}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      <span className="toast-icon" aria-hidden="true"><Icon name={icon} size={15} /></span>
      <p>{item.message}</p>
      {item.action && (
        <button type="button" className="toast-action" onClick={() => { item.action?.onClick(); dismiss(item.id); }}>
          {item.action.label}
        </button>
      )}
      <button type="button" className="toast-close" aria-label={translate("Dismiss notification")} onClick={() => dismiss(item.id)}>
        <Icon name="close" size={14} />
      </button>
    </div>
  );
}

export function useFeedback() {
  const context = useContext(FeedbackContext);
  if (!context) throw new Error("useFeedback must be used inside <FeedbackProvider>.");
  return context;
}
