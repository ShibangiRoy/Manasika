import { getAuthState, whenAuthReady } from "../lib/auth";
import { firebaseConfig, getFirebase } from "../lib/firebase";
import {
  type CreativeUpload, type CreativeUploadMedium, deleteCreativeFile, downloadCreativeFile, listCreativeUploads,
  renameCreativeFile, uploadCreativeFile,
} from "./creativeMediaApi";

/**
 * The creative library. Signed-in people keep files permanently in Firebase Storage
 * (users/{uid}/library/{medium}/…) when the project has a storage bucket (Blaze plan).
 * Everyone else uses the API's archive, which is temporary on Render's free plan.
 */
const MAX_BYTES = 25 * 1024 * 1024;
const allowed: Record<CreativeUploadMedium, { extensions: string[]; error: string }> = {
  image: { extensions: ["png", "jpg", "jpeg", "webp", "gif"], error: "Upload a PNG, JPEG, WebP, or GIF image." },
  music: { extensions: ["txt", "mp3", "wav", "m4a", "aac", "flac", "ogg", "opus", "webm"], error: "Upload an MP3, WAV, M4A, AAC, FLAC, OGG, OPUS, or WEBM audio file." },
  story: { extensions: ["txt", "md", "pdf", "docx", "rtf"], error: "Upload a TXT, Markdown, PDF, DOCX, or RTF story file." },
};
const contentTypes: Record<string, string> = {
  png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", webp: "image/webp", gif: "image/gif",
  txt: "text/plain", md: "text/markdown", pdf: "application/pdf", rtf: "application/rtf",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  mp3: "audio/mpeg", wav: "audio/wav", m4a: "audio/mp4", aac: "audio/aac", flac: "audio/flac", ogg: "audio/ogg", opus: "audio/ogg", webm: "audio/webm",
};

/** True when files are kept permanently for the current person. */
export async function libraryIsPermanent() {
  if (!firebaseConfig?.storageBucket) return false;
  const auth = await whenAuthReady();
  return auth.status === "signed-in";
}

function folder(uid: string, medium: CreativeUploadMedium) {
  return `users/${uid}/library/${medium}`;
}

function currentUid() {
  const auth = getAuthState();
  if (auth.status !== "signed-in") throw new Error("Log in to use your permanent library.");
  return auth.user.uid;
}

type StorageItem = { fullPath: string; name: string };
type StorageMetadata = { size: number; contentType?: string; timeCreated: string; updated: string; customMetadata?: Record<string, string> };

function toUpload(medium: CreativeUploadMedium, item: StorageItem, metadata: StorageMetadata): CreativeUpload {
  const originalName = metadata.customMetadata?.originalName || item.name.replace(/^[\w-]{36}-/, "");
  return {
    id: item.fullPath,
    medium,
    displayName: metadata.customMetadata?.displayName || originalName,
    originalName,
    mimeType: metadata.contentType || "application/octet-stream",
    sizeBytes: metadata.size,
    createdAt: metadata.timeCreated,
    updatedAt: metadata.updated,
  };
}

async function storage() {
  const { app } = await getFirebase();
  const module = await import("firebase/storage");
  const instance = module.getStorage(app);
  const emulator = firebaseConfig?.emulators?.storage;
  if (emulator && !connected) {
    const [host, port] = emulator.split(":");
    module.connectStorageEmulator(instance, host, Number(port));
    connected = true;
  }
  return { ...module, instance };
}
let connected = false;

export async function listLibrary(medium: CreativeUploadMedium): Promise<CreativeUpload[]> {
  if (!await libraryIsPermanent()) return listCreativeUploads(medium);
  const { instance, ref, listAll, getMetadata } = await storage();
  const result = await listAll(ref(instance, folder(currentUid(), medium)));
  const items = await Promise.all(result.items.map(async (item) => toUpload(medium, item, await getMetadata(item) as StorageMetadata)));
  return items.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function addToLibraryFile(medium: CreativeUploadMedium, file: File): Promise<CreativeUpload> {
  if (!await libraryIsPermanent()) return uploadCreativeFile(medium, file);
  const extension = file.name.split(".").pop()?.toLowerCase() ?? "";
  if (!allowed[medium].extensions.includes(extension)) throw new Error(allowed[medium].error);
  if (file.size > MAX_BYTES) throw new Error("File is larger than the 25 MB upload limit.");
  if (!file.size) throw new Error("Choose a file before uploading.");
  // oxlint-disable-next-line no-control-regex -- stripping control characters is the point
  const originalName = file.name.replace(/[\u0000-\u001f\u007f/\\]/g, "").trim().slice(0, 200) || `file.${extension}`;
  const displayName = originalName.replace(/\.[^.]+$/, "");
  const { instance, ref, uploadBytes, getMetadata } = await storage();
  const target = ref(instance, `${folder(currentUid(), medium)}/${crypto.randomUUID()}-${originalName}`);
  await uploadBytes(target, file, { contentType: contentTypes[extension] ?? "application/octet-stream", customMetadata: { displayName, originalName } });
  return toUpload(medium, target, await getMetadata(target) as StorageMetadata);
}

const isStoragePath = (id: string) => id.startsWith("users/");

export async function renameLibraryFile(item: CreativeUpload, displayName: string): Promise<CreativeUpload> {
  if (!isStoragePath(item.id)) return renameCreativeFile(item.id, displayName);
  const { instance, ref, updateMetadata } = await storage();
  const target = ref(instance, item.id);
  const metadata = await updateMetadata(target, { customMetadata: { displayName: displayName.trim().slice(0, 120), originalName: item.originalName } });
  return toUpload(item.medium, target, metadata as StorageMetadata);
}

export async function deleteLibraryFile(item: CreativeUpload) {
  if (!isStoragePath(item.id)) { await deleteCreativeFile(item.id); return; }
  const { instance, ref, deleteObject } = await storage();
  await deleteObject(ref(instance, item.id));
}

export async function downloadLibraryFile(item: CreativeUpload): Promise<Blob> {
  if (!isStoragePath(item.id)) return downloadCreativeFile(item.id);
  const { instance, ref, getBlob } = await storage();
  return getBlob(ref(instance, item.id));
}

/** Removes every permanent file of an account (part of deleting the account). */
export async function deletePermanentLibrary(uid: string) {
  if (!firebaseConfig?.storageBucket) return;
  const { instance, ref, listAll, deleteObject } = await storage();
  for (const medium of ["image", "music", "story"] as const) {
    const result = await listAll(ref(instance, folder(uid, medium)));
    await Promise.all(result.items.map((item) => deleteObject(item)));
  }
}
