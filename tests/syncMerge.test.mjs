// Bringing guest data into an account (shared/syncMerge.js).
import { test } from "node:test";
import assert from "node:assert/strict";
import { isSyncedKey, mergeValue } from "../shared/syncMerge.js";

test("check-ins merge by day; the account's entry wins but keeps the device's notes when it has none", () => {
  const remote = [{ id: "2026-12-01", date: "2026-12-01", mood: 1, tags: [], note: "" }];
  const local = [
    { id: "2026-12-01", date: "2026-12-01", mood: 3, tags: ["Tired"], note: "long day" },
    { id: "2026-12-02", date: "2026-12-02", mood: 0, tags: [], note: "" },
  ];
  const merged = mergeValue("manasika.checkins.v1", remote, local);
  assert.equal(merged.length, 2);
  assert.deepEqual(merged[0], { id: "2026-12-01", date: "2026-12-01", mood: 1, tags: ["Tired"], note: "long day" });
});

test("reflections, goals and tasks merge by id without duplicates, and merging twice changes nothing", () => {
  const remote = [{ id: 1, title: "A" }, { id: 2, title: "B" }];
  const local = [{ id: 2, title: "B (device)" }, { id: 3, title: "C" }];
  const once = mergeValue("manasika.reflections.v1", remote, local);
  assert.deepEqual(once.map((item) => item.id), [1, 2, 3]);
  assert.equal(once[1].title, "B");
  assert.deepEqual(mergeValue("manasika.reflections.v1", once, local), once);
  const goals = mergeValue("manasika.growth.goals.v1", [{ id: "g1", text: "Sleep by 12" }], [{ id: "g2", text: "Walk" }]);
  assert.equal(goals.length, 2);
});

test("the profile prefers the account and fills gaps from the device", () => {
  const merged = mergeValue("manasika.profile.v1",
    { name: "Asha", likes: ["Music"], dislikes: [], supportGoals: [], insightsEnabled: false },
    { name: "A", likes: ["Art", "Music"], dislikes: ["Astrology"], supportGoals: ["Rest & sleep"], insightsEnabled: true });
  assert.equal(merged.name, "Asha");
  assert.deepEqual(merged.likes, ["Music", "Art"]);
  assert.deepEqual(merged.dislikes, ["Astrology"]);
  assert.deepEqual(merged.supportGoals, ["Rest & sleep"]);
  assert.equal(merged.insightsEnabled, false);
});

test("reading progress keeps every article and the earliest dates", () => {
  const merged = mergeValue("manasika.discover.progress.v1",
    { sleep: { openedAt: "2026-12-03", readAt: "2026-12-04" } },
    { sleep: { openedAt: "2026-12-01" }, stress: { openedAt: "2026-12-02" } });
  assert.deepEqual(merged, { sleep: { openedAt: "2026-12-01", readAt: "2026-12-04" }, stress: { openedAt: "2026-12-02" } });
});

test("activity merges by id, newest first, capped", () => {
  const remote = [{ id: "a", date: "2026-12-01T10:00:00Z" }];
  const local = [{ id: "b", date: "2026-12-02T10:00:00Z" }, { id: "a", date: "2026-12-01T10:00:00Z" }];
  assert.deepEqual(mergeValue("manasika.activity.v1", remote, local).map((item) => item.id), ["b", "a"]);
});

test("empty values never overwrite real data; single values prefer the account", () => {
  assert.deepEqual(mergeValue("manasika.reflections.v1", [], [{ id: 1 }]), [{ id: 1 }]);
  assert.deepEqual(mergeValue("manasika.reflections.v1", undefined, [{ id: 1 }]), [{ id: 1 }]);
  assert.deepEqual(mergeValue("manasika.reflections.v1", [{ id: 1 }], []), [{ id: 1 }]);
  assert.equal(mergeValue("manasika.cosmic.birthdate.v1", "2004-05-01", "2003-01-01"), "2004-05-01");
  assert.equal(mergeValue("manasika.cosmic.birthdate.v1", "", "2003-01-01"), "2003-01-01");
  assert.deepEqual(mergeValue("manasika.cosmic.affirmations.v1", ["a"], ["b", "a"]), ["a", "b"]);
});

test("only personal data keys follow the account", () => {
  assert.ok(isSyncedKey("manasika.reflections.v1"));
  assert.ok(isSyncedKey("manasika.preferences.v1"));
  assert.ok(!isSyncedKey("manasika.sync.owner.v1"));
  assert.ok(!isSyncedKey("manasika.student.focusnotify.v1"));
  assert.ok(!isSyncedKey("manasika-creative-media-session"));
});
