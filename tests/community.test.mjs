// Community safety helpers (server/community.mjs).
import { test } from "node:test";
import assert from "node:assert/strict";

process.env.FIREBASE_PROJECT_ID ||= "unit-test";
const { authorHash, containsContactDetails, publicName } = await import("../server/community.mjs");

test("contact details, usernames and links are caught", () => {
  for (const text of ["mail me at asha@example.com", "call 98765 43210", "+91 9876543210", "dm @asha_23 on insta", "see https://example.com", "visit www.mysite.org", "join mygroup.in"]) {
    assert.ok(containsContactDetails(text), text);
  }
});

test("ordinary posts with dates and numbers are allowed", () => {
  for (const text of ["Exam on 2026-12-14, feeling ready", "Slept 7 hours, did 3 chapters", "Finished 12 of 20 problems", "Room 204 study group was nice"]) {
    assert.ok(!containsContactDetails(text), text);
  }
});

test("public names never expose emails and stay short", () => {
  assert.equal(publicName("Asha R"), "Asha R");
  assert.equal(publicName("asha@example.com"), "A Manasika student");
  assert.equal(publicName(""), "A Manasika student");
  assert.equal(publicName("मीरा"), "मीरा");
  assert.equal(publicName("x".repeat(80)).length, 30);
});

test("author tags are stable and don't reveal the uid", () => {
  assert.equal(authorHash("uid-1"), authorHash("uid-1"));
  assert.notEqual(authorHash("uid-1"), authorHash("uid-2"));
  assert.ok(!authorHash("uid-1").includes("uid"));
  assert.equal(authorHash("uid-1").length, 24);
});
