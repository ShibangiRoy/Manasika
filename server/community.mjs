// Moderated community posts. Browsers read published posts straight from Firestore; only this
// server writes them, after the same safety checks the Companion uses.
//
// Firestore layout:
//   communityPosts/{id}    public: circle, text, authorName, authorHash, createdAt, hidden, reportCount
//   communityAuthors/{id}  admin-only: uid of the author (so the public post carries no account id)
//   communityReports/{id}  admin-only: one per post and reporter
import { createHash, randomUUID } from "node:crypto";
import { crisisResources, isConcernMessage, isCrisisMessage } from "../shared/companionSafety.js";
import { verifyFirebaseIdToken } from "./firebaseAuth.mjs";
import { createDocument, deleteDocument, firestoreAdminEnabled, getDocument, queryIds, updateDocument } from "./firestoreAdmin.mjs";
import { moderate } from "./guardrails.mjs";
import { readJson, sendJson } from "./http.mjs";
import { clientIp, retryAfterSeconds, takeAll } from "./rateLimit.mjs";

export const communityCircles = new Set(["quiet-study", "creative-corner", "soft-starts", "friendship"]);
const MAX_POST_LENGTH = 500;
const reportsToHide = Math.max(1, Number(process.env.COMMUNITY_REPORTS_TO_HIDE) || 3);
const postsPerHour = Math.max(1, Number(process.env.COMMUNITY_POSTS_PER_HOUR) || 5);
const postsPerIpPerHour = Math.max(1, Number(process.env.COMMUNITY_POSTS_PER_IP_PER_HOUR) || 20);
const reportsPerHour = Math.max(1, Number(process.env.COMMUNITY_REPORTS_PER_HOUR) || 20);

/** One-way tag that lets an author recognise their own posts without exposing their account id. */
export function authorHash(uid) {
  return createHash("sha256").update(`manasika-community:${uid}`).digest("hex").slice(0, 24);
}

const contactPattern = /[^\s@]+@[^\s@]+\.[a-z]{2,}|\bhttps?:\/\/|\bwww\.|\b[a-z0-9-]+\.(?:com|in|org|net|io|me|co|app|xyz|link)\b|(?:\+?\d[\s().-]?){9,}|@[a-z0-9_.]{3,}/i;

/** Contact details and links aren't allowed: they put students at risk and invite spam. */
export function containsContactDetails(text) {
  return contactPattern.test(text);
}

/** A display name safe to show publicly (no email addresses, sensible length). */
export function publicName(name) {
  const clean = String(name ?? "").replace(/[^\p{L}\p{M}\p{N} .'-]/gu, "").replace(/\s+/g, " ").trim().slice(0, 30);
  return clean && !contactPattern.test(clean) ? clean : "A Manasika student";
}

async function signedInUser(req) {
  const token = req.headers["x-firebase-token"];
  if (typeof token !== "string" || !token) return null;
  try { return await verifyFirebaseIdToken(token); } catch { return null; }
}

/** Removes every post an account wrote (part of deleting the account). */
export async function deleteCommunityPostsFor(uid) {
  if (!firestoreAdminEnabled) return 0;
  const ids = await queryIds("communityAuthors", "uid", uid);
  await Promise.all(ids.map(async (id) => {
    await deleteDocument(`communityPosts/${id}`);
    await deleteDocument(`communityAuthors/${id}`);
  }));
  return ids.length;
}

export async function handleCommunity(req, res, pathname) {
  if (req.method === "GET" && pathname === "/api/community/status") {
    return sendJson(res, 200, { enabled: firestoreAdminEnabled, reportsToHide });
  }
  if (!firestoreAdminEnabled) return sendJson(res, 503, { error: "The shared community isn’t switched on yet." });

  const user = await signedInUser(req);
  if (!user) return sendJson(res, 401, { error: "Log in to take part in the community." });
  const accountTag = authorHash(user.uid);

  if (req.method === "POST" && pathname === "/api/community/posts") {
    let body;
    try { body = await readJson(req, 8_000); } catch (error) { return sendJson(res, 400, { error: error.message }); }
    const text = String(body.text ?? "").trim();
    const circle = String(body.circle ?? "");
    if (!communityCircles.has(circle)) return sendJson(res, 400, { error: "Choose a circle for your post." });
    if (!text) return sendJson(res, 400, { error: "Write something before posting." });
    if (text.length > MAX_POST_LENGTH) return sendJson(res, 400, { error: `Keep posts under ${MAX_POST_LENGTH} characters.` });

    // Someone in crisis needs people and resources now, not a public post.
    if (isCrisisMessage(text)) {
      return sendJson(res, 200, { status: "support", resources: crisisResources });
    }
    if (containsContactDetails(text)) {
      return sendJson(res, 422, { error: "Please leave out contact details, usernames and links — they keep everyone safer." });
    }
    if (!takeAll([
      { key: `community:post:${accountTag}`, limit: postsPerHour },
      { key: `community:post:ip:${clientIp(req)}`, limit: postsPerIpPerHour },
    ])) {
      res.setHeader("Retry-After", String(retryAfterSeconds(`community:post:${accountTag}`)));
      return sendJson(res, 429, { error: "You’ve posted a lot in the last hour. Take a breather and try again later." });
    }
    const verdict = await moderate(text);
    if (!verdict.safe) {
      if (verdict.categories.includes("S11")) return sendJson(res, 200, { status: "support", resources: crisisResources });
      return sendJson(res, 422, { error: "This post can’t be shared because it may go against the community guidelines." });
    }

    const id = randomUUID();
    const post = { circle, text, authorName: publicName(body.name ?? user.name), authorHash: accountTag, createdAt: Date.now(), hidden: false, reportCount: 0 };
    await createDocument("communityAuthors", id, { uid: user.uid, createdAt: post.createdAt });
    await createDocument("communityPosts", id, post);
    return sendJson(res, 201, { status: "published", post: { id, ...post }, concern: isConcernMessage(text) });
  }

  const reportMatch = /^\/api\/community\/posts\/([\w-]{1,64})\/report$/.exec(pathname);
  if (req.method === "POST" && reportMatch) {
    const id = reportMatch[1];
    if (!takeAll([{ key: `community:report:${accountTag}`, limit: reportsPerHour }])) return sendJson(res, 429, { error: "Too many reports in a short time. Please try again later." });
    const post = await getDocument(`communityPosts/${id}`);
    if (!post) return sendJson(res, 404, { error: "That post is no longer available." });
    if (post.authorHash === accountTag) return sendJson(res, 400, { error: "You can delete your own post instead." });
    let reason = "";
    try { reason = String((await readJson(req, 2_000)).reason ?? "").slice(0, 200); } catch { reason = ""; }
    const isNew = await createDocument("communityReports", `${id}_${accountTag}`, { postId: id, reporter: accountTag, reason, createdAt: Date.now() });
    if (isNew) {
      const reportCount = Number(post.reportCount || 0) + 1;
      await updateDocument(`communityPosts/${id}`, { reportCount, hidden: reportCount >= reportsToHide });
    }
    return sendJson(res, 200, { reported: true });
  }

  const postMatch = /^\/api\/community\/posts\/([\w-]{1,64})$/.exec(pathname);
  if (req.method === "DELETE" && postMatch) {
    const id = postMatch[1];
    const author = await getDocument(`communityAuthors/${id}`);
    if (!author) return sendJson(res, 404, { error: "That post is no longer available." });
    if (author.uid !== user.uid) return sendJson(res, 403, { error: "You can only delete your own posts." });
    await deleteDocument(`communityPosts/${id}`);
    await deleteDocument(`communityAuthors/${id}`);
    return sendJson(res, 200, { deleted: true });
  }

  return sendJson(res, 404, { error: "Not found." });
}
