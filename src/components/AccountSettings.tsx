import { useId, useState } from "react";
import { authErrorMessage, changeEmail, changePassword, deleteAccount, resendVerification, signOutAccount, updateDisplayName, type AccountUser } from "../lib/auth";
import { useT } from "../lib/i18n";
import { navigate } from "../lib/router";
import { blockSync, clearAccountDataFromDevice, deleteSyncedData, resumeSync } from "../lib/sync";
import { deleteAccountArchive } from "../services/creativeMediaApi";
import { deletePermanentLibrary } from "../services/creativeLibrary";
import { useFeedback } from "./Feedback";
import { Icon } from "./Icon";
import { Button } from "./ui";

type Panel = "none" | "email" | "password" | "delete";
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** Account tab in Settings: name, email, password, sign out and account deletion. */
export function AccountSettings({ user, close }: { user: AccountUser; close: () => void }) {
  const t = useT();
  const { toast, confirm } = useFeedback();
  const usesPassword = user.providers.includes("password");
  const [name, setName] = useState(user.displayName ?? "");
  const [panel, setPanel] = useState<Panel>("none");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const ids = { name: useId(), current: useId(), email: useId(), password: useId() };

  const open = (next: Panel) => {
    setPanel(panel === next ? "none" : next);
    setError("");
    setCurrentPassword("");
    setNewEmail("");
    setNewPassword("");
  };

  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    setError("");
    try {
      await action();
    } catch (caught) {
      setError(t(authErrorMessage(caught)));
    } finally {
      setBusy(false);
    }
  };

  const saveName = () => run(async () => {
    await updateDisplayName(name);
    toast({ message: t("Name updated.") });
  });

  const saveEmail = () => {
    if (!emailPattern.test(newEmail.trim())) { setError(t("That doesn’t look like an email address.")); return; }
    void run(async () => {
      await changeEmail(newEmail, currentPassword);
      toast({ message: t("We sent a link to {email}. Your email changes once you open it.", { email: newEmail.trim() }) });
      open("none");
    });
  };

  const savePassword = () => {
    if (newPassword.length < 8) { setError(t("Use at least {count} characters.", { count: 8 })); return; }
    void run(async () => {
      await changePassword(currentPassword, newPassword);
      toast({ message: t("Password changed.") });
      open("none");
    });
  };

  const removeAccount = async () => {
    const sure = await confirm({
      title: t("Delete your account?"),
      message: t("This permanently deletes your account, everything synced to it and your saved creations. This can’t be undone."),
      confirmLabel: t("Delete my account"),
      cancelLabel: t("Cancel"),
      danger: true,
    });
    if (!sure) return;
    await run(async () => {
      blockSync(user.uid);
      try {
        await deleteAccount(usesPassword ? currentPassword : undefined, async (uid, idToken) => {
          await deleteSyncedData(uid);
          await deletePermanentLibrary(uid);
          await deleteAccountArchive(idToken);
        });
      } catch (error) {
        resumeSync(user.uid);
        throw error;
      }
      clearAccountDataFromDevice();
      close();
      navigate("home");
      toast({ message: t("Your account and its data have been deleted.") });
    });
  };

  const signOut = () => run(async () => {
    await signOutAccount();
    close();
    toast({ message: t("You’ve signed out. Your data is safe in your account and has been removed from this device.") });
  });

  const passwordField = (
    <label className="field" htmlFor={ids.current}>
      <span>{t("Current password")}</span>
      <input id={ids.current} type="password" autoComplete="current-password" value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} />
    </label>
  );

  return (
    <div className="settings-body account-settings">
      <div className="account-summary">
        <span className="avatar" aria-hidden="true">{(user.displayName || user.email || "M").trim().slice(0, 1).toUpperCase()}</span>
        <div>
          <b>{user.displayName || t("Your account")}</b>
          <small>{user.email}</small>
          {user.email && (user.emailVerified
            ? <span className="verified-pill"><Icon name="check" size={13} /> {t("Verified")}</span>
            : <button type="button" className="text-link" onClick={() => void run(async () => { await resendVerification(); toast({ message: t("Verification link sent to {email}.", { email: user.email ?? "" }) }); })}>{t("Not verified · resend link")}</button>)}
        </div>
      </div>

      <div className="field-with-action">
        <label className="field" htmlFor={ids.name}>
          <span>{t("Display name")}</span>
          <input id={ids.name} value={name} maxLength={60} onChange={(event) => setName(event.target.value)} autoComplete="nickname" />
        </label>
        <Button variant="secondary" onClick={() => void saveName()} disabled={busy || name.trim() === (user.displayName ?? "")}>{t("Save")}</Button>
      </div>

      {usesPassword && (
        <div className="account-actions">
          <button type="button" className="setting-row account-row" aria-expanded={panel === "email"} onClick={() => open("email")}>
            <span><b>{t("Change email")}</b><small>{t("We’ll send a confirmation link to the new address.")}</small></span>
            <Icon name="mail" />
          </button>
          {panel === "email" && (
            <div className="account-panel">
              <label className="field" htmlFor={ids.email}>
                <span>{t("New email")}</span>
                <input id={ids.email} type="email" autoComplete="email" value={newEmail} onChange={(event) => setNewEmail(event.target.value)} />
              </label>
              {passwordField}
              <Button onClick={saveEmail} disabled={busy}>{busy ? t("Sending…") : t("Send confirmation link")}</Button>
            </div>
          )}
          <button type="button" className="setting-row account-row" aria-expanded={panel === "password"} onClick={() => open("password")}>
            <span><b>{t("Change password")}</b><small>{t("At least {count} characters.", { count: 8 })}</small></span>
            <Icon name="lock" />
          </button>
          {panel === "password" && (
            <div className="account-panel">
              {passwordField}
              <label className="field" htmlFor={ids.password}>
                <span>{t("New password")}</span>
                <input id={ids.password} type="password" autoComplete="new-password" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} />
              </label>
              <Button onClick={savePassword} disabled={busy}>{t("Update password")}</Button>
            </div>
          )}
        </div>
      )}

      {error && <p className="auth-error" role="alert"><Icon name="close" size={16} /> {error}</p>}

      <Button variant="secondary" icon="logout" onClick={() => void signOut()} disabled={busy}>{t("Sign out")}</Button>

      <section className="danger-zone" aria-labelledby="danger-zone-title">
        <h3 id="danger-zone-title">{t("Delete account")}</h3>
        <p>{t("Removes your account, your synced entries and your saved creations for good.")}</p>
        {panel === "delete" ? (
          <div className="account-panel">
            {usesPassword ? passwordField : <small>{t("You’ll be asked to confirm with Google.")}</small>}
            <Button variant="danger" onClick={() => void removeAccount()} disabled={busy || (usesPassword && !currentPassword)}>{busy ? t("Deleting…") : t("Delete my account")}</Button>
          </div>
        ) : (
          <Button variant="ghost" onClick={() => open("delete")}>{t("Delete my account…")}</Button>
        )}
      </section>
    </div>
  );
}
