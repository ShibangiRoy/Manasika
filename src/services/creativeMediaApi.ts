import { getAuthState, getIdToken, subscribeAuth, whenAuthReady } from "../lib/auth";

export type CreativeMediaItem = {
  id: string;
  prompt: string;
  model: string;
  mimeType: string;
  createdAt: string;
  expiresAt: string;
  url: string;
};

export type CreativeMediaStatus = {
  providerConfigured: boolean;
  textGenerationConfigured: boolean;
  model: string;
  archiveDays: number;
  generationLimitPerHour: number;
};

export type CreativeUploadMedium = "image" | "music" | "story";
export type CreativeUpload = {
  id: string;
  medium: CreativeUploadMedium;
  displayName: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  createdAt: string;
  updatedAt: string;
};

const apiBase = (import.meta.env.VITE_CREATIVE_MEDIA_API_URL || "").replace(/\/$/, "");
const sessionStorageKey = "manasika-creative-media-session";
let sessionPromise: Promise<{ ready: boolean; accountType: string; token: string }> | null = null;
let warmupPromise: Promise<boolean> | null = null;

/** Wake a sleeping API service without creating a session or calling a paid provider. */
export function warmCreativeApi() {
  if (!warmupPromise) {
    warmupPromise = (async () => {
      const delays = [0, 2_000, 4_000, 7_000, 10_000, 10_000, 10_000, 10_000];
      for (const delay of delays) {
        if (delay) await new Promise((resolve) => window.setTimeout(resolve, delay));
        try {
          // No abort signal: an aborted request logs a console error on every page. Instead
          // we stop waiting after 12 s and let the request finish quietly in the background.
          const ok = await Promise.race([
            fetch(`${apiBase}/healthz`, { cache: "no-store" }).then((response) => response.ok).catch(() => false),
            new Promise<boolean>((resolve) => window.setTimeout(() => resolve(false), 12_000)),
          ]);
          if (ok) return true;
        } catch {
          // Render may still be waking or restarting. Continue with a bounded retry.
        }
      }
      return false;
    })().finally(() => { warmupPromise = null; });
  }
  return warmupPromise;
}

/** An error response from the API, with its HTTP status (e.g. 429 for rate limits). */
export class ApiError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
    this.name = "ApiError";
  }
}

async function apiRequest<T>(url: string, init?: RequestInit, retried = false): Promise<T> {
  // Every call except the session handshake waits for a session, so parallel requests on a
  // first visit don't race ahead without a token (and log 401s).
  if (url !== "/api/creative/session") await startCreativeSession();
  const headers = new Headers(init?.headers);
  const token = localStorage.getItem(sessionStorageKey);
  if (token) headers.set("Authorization", `Bearer ${token}`);
  const response = await fetch(`${apiBase}${url}`, {
    ...init,
    headers,
    credentials: apiBase ? "omit" : "same-origin",
  });
  // Session tokens expire and older tokens must be upgraded: renew once and retry.
  if (response.status === 401 && !retried && url !== "/api/creative/session") {
    sessionPromise = null;
    await startCreativeSession();
    return apiRequest<T>(url, init, true);
  }
  const body = await response.json().catch(() => ({})) as { error?: string };
  if (!response.ok) throw new ApiError(body.error || `Request failed (${response.status}).`, response.status);
  return body as T;
}

/** Which account the stored session token belongs to ("" for a guest). Kept with the token so it survives reloads. */
const sessionOwnerKey = "manasika-creative-media-session-owner";
function storedOwner() {
  try { return localStorage.getItem(sessionOwnerKey) ?? ""; } catch { return ""; }
}

// Signing in or out switches the archive: drop the session so the next call starts the right one.
subscribeAuth(() => {
  const { user, status } = getAuthState();
  if (status === "loading") return;
  const owner = user?.uid ?? "";
  if (owner === storedOwner()) return;
  sessionPromise = null;
  // A guest token is kept on sign-in so the API can move the guest archive into the account.
  // An account's token is never reused after signing out or switching accounts.
  if (storedOwner()) {
    try {
      localStorage.removeItem(sessionStorageKey);
      localStorage.removeItem(sessionOwnerKey);
    } catch { /* ignore */ }
  }
});

/** Deletes a signed-in account's creative archive (part of deleting the account). */
export async function deleteAccountArchive(idToken: string) {
  const response = await fetch(`${apiBase}/api/creative/account`, {
    method: "DELETE",
    headers: { "X-Firebase-Token": idToken },
    credentials: apiBase ? "omit" : "same-origin",
  });
  if (!response.ok) {
    const body = await response.json().catch(() => ({})) as { error?: string };
    throw new ApiError(body.error || `Request failed (${response.status}).`, response.status);
  }
  try {
    localStorage.removeItem(sessionStorageKey);
    localStorage.removeItem(sessionOwnerKey);
  } catch { /* ignore */ }
}

export function startCreativeSession() {
  if (!sessionPromise) {
    sessionPromise = (async () => {
      const { user } = await whenAuthReady();
      const idToken = user ? await getIdToken() : null;
      const session = await apiRequest<{ ready: boolean; accountType: string; token: string }>(
        "/api/creative/session",
        idToken ? { headers: { "X-Firebase-Token": idToken } } : undefined,
      );
      localStorage.setItem(sessionStorageKey, session.token);
      localStorage.setItem(sessionOwnerKey, user?.uid ?? "");
      return session;
    })().catch((error) => {
      sessionPromise = null;
      throw error;
    });
  }
  return sessionPromise;
}

export function getCreativeMediaStatus() {
  return apiRequest<CreativeMediaStatus>("/api/creative/status");
}

export async function getCreativeTrainingConsent() {
  await startCreativeSession();
  return apiRequest<{ enabled: boolean }>("/api/creative/training/consent");
}

export async function setCreativeTrainingConsent(enabled: boolean) {
  await startCreativeSession();
  return apiRequest<{ enabled: boolean; removed: boolean }>("/api/creative/training/consent", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ enabled }),
  });
}

export async function saveTrainingArtwork(file: File, prompt: string) {
  await startCreativeSession();
  const data = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => typeof reader.result === "string" ? resolve(reader.result) : reject(new Error("The artwork could not be read."));
    reader.onerror = () => reject(new Error("The artwork could not be read."));
    reader.readAsDataURL(file);
  });
  return apiRequest<{ id: string; stored: boolean }>("/api/creative/training/artwork", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ prompt, data }),
  });
}

export async function listCreativeMedia() {
  const result = await apiRequest<{ items: CreativeMediaItem[] }>("/api/creative/media");
  return result.items;
}

export async function listCreativeUploads(medium: CreativeUploadMedium) {
  await startCreativeSession();
  const result = await apiRequest<{ items: CreativeUpload[] }>(`/api/creative/uploads?medium=${medium}`);
  return result.items;
}

export async function uploadCreativeFile(medium: CreativeUploadMedium, file: File) {
  await startCreativeSession();
  const result = await apiRequest<{ item: CreativeUpload }>(`/api/creative/uploads?medium=${medium}`, {
    method: "POST",
    headers: { "Content-Type": file.type || "application/octet-stream", "X-File-Name": encodeURIComponent(file.name) },
    body: file,
  });
  return result.item;
}

export async function renameCreativeFile(id: string, displayName: string) {
  await startCreativeSession();
  const result = await apiRequest<{ item: CreativeUpload }>(`/api/creative/uploads/${encodeURIComponent(id)}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ displayName }),
  });
  return result.item;
}

export async function deleteCreativeFile(id: string) {
  await startCreativeSession();
  return apiRequest<{ deleted: boolean }>(`/api/creative/uploads/${encodeURIComponent(id)}`, { method: "DELETE" });
}

export async function downloadCreativeFile(id: string) {
  await startCreativeSession();
  const headers = new Headers();
  const token = localStorage.getItem(sessionStorageKey);
  if (token) headers.set("Authorization", `Bearer ${token}`);
  const response = await fetch(`${apiBase}/api/creative/uploads/${encodeURIComponent(id)}/file`, {
    headers,
    credentials: apiBase ? "omit" : "same-origin",
  });
  if (!response.ok) {
    const body = await response.json().catch(() => ({})) as { error?: string };
    throw new Error(body.error || `File download failed (${response.status}).`);
  }
  return response.blob();
}

/**
 * Loads a saved image from the archive. The file endpoint needs the session token, which an
 * <img src> cannot send, so the image is fetched here and shown from a temporary blob: URL.
 * The caller must release the URL with URL.revokeObjectURL when done.
 */
/** Loads a saved image's bytes from the archive (the file endpoint needs the session token). */
export async function loadCreativeMediaBlob(path: string, retried = false): Promise<Blob> {
  await startCreativeSession();
  const headers = new Headers();
  const token = localStorage.getItem(sessionStorageKey);
  if (token) headers.set("Authorization", `Bearer ${token}`);
  const response = await fetch(`${apiBase}${path}`, { headers, credentials: apiBase ? "omit" : "same-origin" });
  if (response.status === 401 && !retried) {
    sessionPromise = null;
    return loadCreativeMediaBlob(path, true);
  }
  if (!response.ok) throw new Error(`Saved image could not be loaded (${response.status}).`);
  const blob = await response.blob();
  if (!blob.type.startsWith("image/")) throw new Error("Saved image has an unexpected format.");
  return blob;
}

export async function loadCreativeMediaObjectUrl(path: string): Promise<string> {
  return URL.createObjectURL(await loadCreativeMediaBlob(path));
}

export function generateCreativeImage(prompt: string) {
  return apiRequest<CreativeMediaItem>("/api/creative/generate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ prompt }),
  });
}

export function generateCreativeText(medium: "music" | "story", prompt: string) {
  return apiRequest<{ content: string; createdAt: string; safety?: "crisis" }>("/api/creative/generate-text", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ medium, prompt }),
  });
}

export function deleteCreativeMedia(id: string) {
  return apiRequest<{ deleted: boolean }>(`/api/creative/media/${encodeURIComponent(id)}`, { method: "DELETE" });
}

export type CompanionTurn = { role: "user" | "assistant"; text: string };

export async function getCompanionMemoryReply(message: string, history: CompanionTurn[] = []) {
  return apiRequest<{ reply: string | null; safety?: string }>("/api/creative/companion-reply", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ message, history }),
  });
}

export async function saveCreativeInput(medium: "image" | "music" | "story", prompt: string, content = "") {
  await startCreativeSession();
  return apiRequest<{ id: string; stored: boolean; createdAt: string }>("/api/creative/inputs", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ medium, prompt, content }),
  });
}
