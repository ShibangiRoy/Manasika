import { useFeedback } from "./Feedback";
import { useState } from "react";
import { updatePreferences, usePreferences } from "../lib/preferences";
import { type ActivityItem, type UserProfile } from "../types";
import { Icon } from "./Icon";
import { Button, Modal, Tag } from "./ui";

export function Settings({ close, profile, setProfile, activity, clearLocalData }: { close: () => void; profile: UserProfile; setProfile: React.Dispatch<React.SetStateAction<UserProfile>>; activity: ActivityItem[]; clearLocalData: () => void }) {
  const { toast, confirm } = useFeedback();
  const [tab, setTab] = useState("Preferences");
  const preferences = usePreferences();
  const toggleReminder = async (enabled: boolean) => {
    if (!enabled) { updatePreferences({ reminderEnabled: false }); return; }
    if ("Notification" in window && Notification.permission === "default") await Notification.requestPermission();
    updatePreferences({ reminderEnabled: true });
    toast({ message: "Reminder on." + ("Notification" in window && Notification.permission !== "granted" ? " Notifications are blocked, so it will appear inside Manasika instead." : "") });
  };
  return (
    <Modal title="Your preferences" close={close}>
      <div className="settings-tabs">
        {["Preferences", "Reminders", "Privacy & data"].map((t) => (
          <Tag key={t} active={tab === t} onClick={() => setTab(t)}>
            {t}
          </Tag>
        ))}
      </div>
      {tab === "Preferences" && (
        <div className="settings-body">
          <label className="field">
            <span>Preferred name</span>
            <input value={profile.name} onChange={(event) => setProfile((p) => ({ ...p, name: event.target.value }))} placeholder="Your preferred name" />
          </label>
          <label className="setting-row">
            <span>
              <b>Cosmic Corner</b>
              <small>Show astrology and tarot in the menu and on My Space. Turn off to hide it everywhere.</small>
            </span>
            <span className="switch">
              <input type="checkbox" role="switch" checked={preferences.cosmicEnabled} onChange={(event) => { updatePreferences({ cosmicEnabled: event.target.checked }); toast({ message: event.target.checked ? "Cosmic Corner is back in your menu." : "Cosmic Corner is hidden." }); }} />
              <i />
            </span>
          </label>
          <p className="settings-note">More languages are on the way.</p>
        </div>
      )}
      {tab === "Reminders" && (
        <div className="settings-body">
          <label className="setting-row">
            <span>
              <b>Daily check-in reminder</b>
              <small>One gentle nudge at your chosen time if you haven’t checked in yet. Works while Manasika is open in a browser tab.</small>
            </span>
            <span className="switch">
              <input type="checkbox" role="switch" checked={preferences.reminderEnabled} onChange={(event) => void toggleReminder(event.target.checked)} />
              <i />
            </span>
          </label>
          <label className="field">
            <span>Reminder time</span>
            <input type="time" value={preferences.reminderTime} disabled={!preferences.reminderEnabled} onChange={(event) => updatePreferences({ reminderTime: event.target.value || "20:00" })} />
          </label>
          <p className="settings-note">At most one reminder a day — we won’t keep nudging if you don’t respond.</p>
        </div>
      )}
      {tab === "Privacy & data" && (
        <div className="settings-body">
          <div className="privacy-box">
            <Icon name="lock" />
            <p>
              <b>Your reflections and check-ins are private.</b>
              <br />
              Your profile, check-ins, reflections, goals and notes are stored in this browser only. Community drafts are not shared with other people.
            </p>
          </div>
          {profile.insightsEnabled && <section className="activity-log"><h3>Private activity log</h3><p>Saved check-ins, reflections and onboarding from this browser. Message and journal contents are not included.</p>{activity.length ? <ul>{activity.slice(0, 20).map((item) => <li key={item.id}><span>{item.action} · {item.area}</span><small>{new Date(item.date).toLocaleString()}</small></li>)}</ul> : <small>No activity recorded yet.</small>}</section>}
          <Button
            variant="secondary"
            onClick={() => {
              const data: Record<string, unknown> = { exportedAt: new Date().toISOString() };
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
            Export my data
          </Button>
          <Button
            variant="ghost"
            onClick={async () => {
              const ok = await confirm({ title: "Delete all local data?", message: "Your check-ins, reflections, goals and preferences saved in this browser will be permanently deleted. This can’t be undone.", confirmLabel: "Delete everything", danger: true });
              if (!ok) return;
              clearLocalData();
              toast({ message: "All local data was deleted." });
            }}
          >
            Delete all local data
          </Button>
          <p className="settings-note">
            Your check-ins, reflections and preferences are stored only in this browser and are not encrypted. On a shared or
            school computer, delete your local data when you finish.
          </p>
        </div>
      )}
      <div className="modal-actions">
        <small className="settings-autosave"><Icon name="check" size={14} /> Changes save automatically</small>
        <Button onClick={close}>Done</Button>
      </div>
    </Modal>
  );
}
