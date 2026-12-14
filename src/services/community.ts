import { getIdToken } from "../lib/auth";
import { firebaseConfigured, getFirebase } from "../lib/firebase";
import { ApiError } from "./creativeMediaApi";

/** A published community post as stored in Firestore (public fields only). */
export type SharedPost = {
  id: string;
  circle: string;
  text: string;
  authorName: string;
  authorHash: string;
  createdAt: number;
};

export type PublishResult =
  | { status: "published"; post: SharedPost; concern: boolean }
  | { status: "support" };

const apiBase = (import.meta.env.VITE_CREATIVE_MEDIA_API_URL || "").replace(/\/$/, "");

async function communityRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const idToken = await getIdToken();
  const headers = new Headers(init.headers);
  if (idToken) headers.set("X-Firebase-Token", idToken);
  if (init.body) headers.set("Content-Type", "application/json");
  const response = await fetch(`${apiBase}${path}`, { ...init, headers, credentials: apiBase ? "omit" : "same-origin" });
  const body = await response.json().catch(() => ({})) as { error?: string };
  if (!response.ok) throw new ApiError(body.error || `Request failed (${response.status}).`, response.status);
  return body as T;
}

let statusPromise: Promise<boolean> | null = null;
/** Whether the shared community is available (Firebase on this site and on the API). */
export function sharedCommunityEnabled(): Promise<boolean> {
  if (!firebaseConfigured) return Promise.resolve(false);
  statusPromise ??= communityRequest<{ enabled: boolean }>("/api/community/status")
    .then((status) => status.enabled)
    .catch(() => { statusPromise = null; return false; });
  return statusPromise;
}

/** Live feed of visible posts, newest first. Returns an unsubscribe function. */
export function watchPosts(circle: string | null, onPosts: (posts: SharedPost[]) => void, onError: () => void) {
  let unsubscribe = () => {};
  let cancelled = false;
  void (async () => {
    const { db } = await getFirebase();
    const { collection, limit, onSnapshot, orderBy, query, where } = await import("firebase/firestore");
    if (cancelled) return;
    const filters = [where("hidden", "==", false), ...(circle ? [where("circle", "==", circle)] : [])];
    const feed = query(collection(db, "communityPosts"), ...filters, orderBy("createdAt", "desc"), limit(50));
    unsubscribe = onSnapshot(feed, (snapshot) => {
      onPosts(snapshot.docs.map((item) => ({ id: item.id, ...(item.data() as Omit<SharedPost, "id">) })));
    }, onError);
  })().catch(onError);
  return () => { cancelled = true; unsubscribe(); };
}

export function publishPost(input: { circle: string; text: string; name: string }) {
  return communityRequest<PublishResult>("/api/community/posts", { method: "POST", body: JSON.stringify(input) });
}

export function reportPost(id: string, reason: string) {
  return communityRequest<{ reported: boolean }>(`/api/community/posts/${encodeURIComponent(id)}/report`, { method: "POST", body: JSON.stringify({ reason }) });
}

export function deletePost(id: string) {
  return communityRequest<{ deleted: boolean }>(`/api/community/posts/${encodeURIComponent(id)}`, { method: "DELETE" });
}

/** The same one-way tag the API puts on posts, so people can recognise their own. */
export async function authorTagFor(uid: string) {
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`manasika-community:${uid}`));
  return [...new Uint8Array(bytes)].map((byte) => byte.toString(16).padStart(2, "0")).join("").slice(0, 24);
}
