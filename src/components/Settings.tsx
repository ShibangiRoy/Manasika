import { useFeedback } from "./Feedback";
import { useState } from "react";
import { useAuth } from "../lib/auth";
import { AccountSettings } from "./AccountSettings";
import { languages, useT } from "../lib/i18n";
import { updatePreferences, usePreferences } from "../lib/preferences";
import { type ActivityItem, type UserProfile } from "../types";
import { Icon } from "./Icon";
import { Button, Modal, Tag } from "./ui";

export function Settings({ close, profile, setProfile, activity, clearLocalData }: { close: () => void; profile: UserProfile; setProfile: React.Dispatch<React.SetStateAction<UserProfile>>; activity: ActivityItem[]; clearLocalData: () => void }) {
  const { toast, confirm } = useFeedback();
  const t = useT();
  const account = useAuth();
  const signedIn = account.status === "signed-in";
  const [tab, setTab] = useState("Preferences");
  const preferences = usePreferences();
  const toggleReminder = async (enabled: boolean) => {
    if (!enabled) { updatePreferences({ reminderEnabled: false }); return; }
    if ("Notification" in window && Notification.permission === "default") await Notification.requestPermission();
    updatePreferences({ reminderEnabled: true });
    toast({ message: t("Reminder on.") + ("Notification" in window && Notification.permission !== "granted" ? " " + t("Notifications are blocked, so it will appear inside Manasika instead.") : "") });
  };
  return (
    <Modal title={t("Your preferences")} close={close}>
      <div className="settings-tabs">
        {[...(signedIn ? ["Account"] : []), "Preferences", "Reminders", "Privacy & data"].map((label) => (
          <Tag key={label} active={tab === label} onClick={() => setTab(label)}>
            {t(label)}
          </Tag>
        ))}
      </div>
      {tab === "Account" && account.status === "signed-in" && <AccountSettings user={account.user} close={close} />}
      {tab === "Preferences" && (
        <div className="settings-body">
          <label className="field">
            <span>{t("Preferred name")}</span>
            <input value={profile.name} onChange={(event) => setProfile((p) => ({ ...p, name: event.target.value }))} placeholder={t("Your preferred name")} />
          </label>
          <label className="setting-row">
            <span>
              <b>{t("Cosmic Corner")}</b>
              <small>{t("Show astrology and tarot in the menu and on My Space. Turn off to hide it everywhere.")}</small>
            </span>
            <span className="switch">
              <input type="checkbox" role="switch" checked={preferences.cosmicEnabled} onChange={(event) => { updatePreferences({ cosmicEnabled: event.target.checked }); toast({ message: t(event.target.checked ? "Cosmic Corner is back in your menu." : "Cosmic Corner is hidden.") }); }} />
              <i />
            </span>
          </label>
          <fieldset className="language-field">
            <legend>{t("Language")}</legend>
            <div className="kicker">
              {languages.map((language) => (
                <Tag key={language.id} active={preferences.language === language.id} onClick={() => updatePreferences({ language: language.id })}>
                  <span lang={language.id}>{language.native}</span>
                </Tag>
              ))}
            </div>
            <small>{t("Menus, My Space, check-ins, the companion and support are translated. Articles and practices are in English for now.")}</small>
          </fieldset>
        </div>
      )}
      {tab === "Reminders" && (
        <div className="settings-body">
          <label className="setting-row">
            <span>
              <b>{t("Daily check-in reminder")}</b>
              <small>{t("One gentle nudge at your chosen time if you haven’t checked in yet. Works while Manasika is open in a browser tab.")}</small>
            </span>
            <span className="switch">
              <input type="checkbox" role="switch" checked={preferences.reminderEnabled} onChange={(event) => void toggleReminder(event.target.checked)} />
              <i />
            </span>
          </label>
          <label className="field">
            <span>{t("Reminder time")}</span>
            <input type="time" value={preferences.reminderTime} disabled={!preferences.reminderEnabled} onChange={(event) => updatePreferences({ reminderTime: event.target.value || "20:00" })} />
          </label>
          <p className="settings-note">{t("At most one reminder a day — we won’t keep nudging if you don’t respond.")}</p>
        </div>
      )}
      {tab === "Privacy & data" && (
        <div className="settings-body">
          <div className="privacy-box">
            <Icon name="lock" />
            <p>
              <b>{t("Your reflections and check-ins are private.")}</b>
              <br />
              {signedIn
                ? t("Your profile, check-ins, reflections, goals and notes are saved to your account so they follow you across devices. Only you can read them.")
                : t("Your profile, check-ins, reflections, goals and notes are stored in this browser only. Community drafts are not shared with other people.")}
            </p>
          </div>
          {profile.insightsEnabled && <section className="activity-log"><h3>Private activity log</h3><p>Saved check-ins, reflections and onboarding from this browser. Message and journal contents are not included.</p>{activity.length ? <ul>{activity.slice(0, 20).map((item) => <li key={item.id}><span>{item.action} · {item.area}</span><small>{new Date(item.date).toLocaleString()}</small></li>)}</ul> : <small>No activity recorded yet.</small>}</section>}
          <Button
            variant="secondary"
            onClick={() => {
              const data: Record<string, unknown> = { exportedAt: new Date().toISOString() };
              if (account.status === "signed-in") data.account = { uid: account.user.uid, email: account.user.email, displayName: account.user.displayName, emailVerified: account.user.emailVerified, signInMethods: account.user.providers };
              for (const key of Object.keys(localStorage).filter((item) => item.startsWith("manasika.")).sort()) {
                try { data[key] = JSON.parse(localStorage.getItem(key) ?? "null"); } catch { data[key] = localStorage.getItem(key); }
              }
              const file = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
              const link = document.createElement("a");
              link.href = URL.createObjectURL(file);
              link.download = "manasika-data.json";
              link.click();
              URL.revokeObjectURL(link.href);
            }}
          >
            {t("Export my data")}
          </Button>
          <Button
            variant="ghost"
            onClick={async () => {
              const ok = await confirm({ title: t("Delete all local data?"), message: t("Your check-ins, reflections, goals and preferences saved in this browser will be permanently deleted. This can’t be undone."), confirmLabel: t("Delete everything"), cancelLabel: t("Cancel"), danger: true });
              if (!ok) return;
              clearLocalData();
              toast({ message: t("All local data was deleted.") });
            }}
          >
            {t("Delete all local data")}
          </Button>
          <p className="settings-note">
            {signedIn
              ? t("On a shared or school computer, sign out when you finish — that removes your data from this browser while keeping it safe in your account.")
              : t("Your check-ins, reflections and preferences are stored only in this browser and are not encrypted. On a shared or school computer, delete your local data when you finish.")}
          </p>
        </div>
      )}
      <div className="modal-actions">
        <small className="settings-autosave"><Icon name="check" size={14} /> {t("Changes save automatically")}</small>
        <Button onClick={close}>{t("Done")}</Button>
      </div>
    </Modal>
  );
}
