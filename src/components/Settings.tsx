import { useFeedback } from "./Feedback";
import { useState } from "react";
import { type ActivityItem, type MoodCheckIn, type UserProfile } from "../types";
import { Icon } from "./Icon";
import { Button, Modal, Tag } from "./ui";

export function Settings({ close, profile, setProfile, checkIns, activity, clearLocalData }: { close: () => void; profile: UserProfile; setProfile: React.Dispatch<React.SetStateAction<UserProfile>>; checkIns: MoodCheckIn[]; activity: ActivityItem[]; clearLocalData: () => void }) {
  const { toast, confirm } = useFeedback();
  const [tab, setTab] = useState("Preferences");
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
          <label className="field">
            <span>Language</span>
            <select defaultValue="English">
              <option>English</option>
              <option>Hindi</option>
              <option>Bengali</option>
            </select>
          </label>
          <label className="setting-row">
            <span>
              <b>Cosmic Corner</b>
              <small>Keep astrology separate from wellness recommendations</small>
            </span>
            <span className="switch">
              <input type="checkbox" defaultChecked />
              <i />
            </span>
          </label>
        </div>
      )}
      {tab === "Reminders" && (
        <div className="settings-body">
          <label className="setting-row">
            <span>
              <b>Daily check-in reminder</b>
              <small>A single gentle reminder at your chosen time</small>
            </span>
            <span className="switch">
              <input type="checkbox" defaultChecked />
              <i />
            </span>
          </label>
          <label className="field">
            <span>Reminder time</span>
            <input type="time" defaultValue="20:00" />
          </label>
          <p className="settings-note">We won’t repeatedly notify you if you don’t respond.</p>
        </div>
      )}
      {tab === "Privacy & data" && (
        <div className="settings-body">
          <div className="privacy-box">
            <Icon name="lock" />
            <p>
              <b>Your reflections and check-ins are private.</b>
              <br />
              This prototype stores profile, check-ins, reflections, posts, and activity on this device only. Community drafts are not shared or synced with other people.
            </p>
          </div>
          {profile.insightsEnabled && <section className="activity-log"><h3>Private activity log</h3><p>Section visits and saved check-ins from this browser. Message and journal contents are not included.</p>{activity.length ? <ul>{activity.slice(0, 20).map((item) => <li key={item.id}><span>{item.action} · {item.area}</span><small>{new Date(item.date).toLocaleString()}</small></li>)}</ul> : <small>No activity recorded yet.</small>}</section>}
          <Button
            variant="secondary"
            onClick={() => {
              const file = new Blob(
                [JSON.stringify({ profile, checkIns, activity, reflections: JSON.parse(localStorage.getItem("manasika.reflections.v1") || "[]"), posts: JSON.parse(localStorage.getItem("manasika.community.posts.v1") || "[]"), joinedGroups: JSON.parse(localStorage.getItem("manasika.community.groups.v1") || "[]") }, null, 2)],
                { type: "application/json" },
              );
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
        <Button onClick={close}>Save preferences</Button>
      </div>
    </Modal>
  );
}
