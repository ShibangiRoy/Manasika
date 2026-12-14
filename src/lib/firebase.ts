import type { FirebaseApp } from "firebase/app";
import type { Auth } from "firebase/auth";
import type { Firestore } from "firebase/firestore";

/**
 * Firebase (Authentication + Firestore). Optional: without a web config the app runs in guest
 * mode and none of the Firebase SDK is downloaded.
 *
 * The config comes from the static site's build environment (VITE_FIREBASE_*). Tests and
 * self-hosters can instead set `window.__MANASIKA_FIREBASE__` before the app loads, which
 * also allows pointing at the local emulators.
 */
export type FirebaseWebConfig = {
  apiKey: string;
  authDomain: string;
  projectId: string;
  appId: string;
  messagingSenderId?: string;
  storageBucket?: string;
  /** Local emulator hosts, e.g. { auth: "http://127.0.0.1:9099", firestore: "127.0.0.1:8085", storage: "127.0.0.1:9199" }. */
  emulators?: { auth?: string; firestore?: string; storage?: string };
};

declare global {
  interface Window { __MANASIKA_FIREBASE__?: FirebaseWebConfig }
}

function readConfig(): FirebaseWebConfig | null {
  const runtime = typeof window !== "undefined" ? window.__MANASIKA_FIREBASE__ : undefined;
  const env = import.meta.env;
  const config: Partial<FirebaseWebConfig> = runtime ?? {
    apiKey: env.VITE_FIREBASE_API_KEY,
    authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
    projectId: env.VITE_FIREBASE_PROJECT_ID,
    appId: env.VITE_FIREBASE_APP_ID,
    messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID,
    storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET,
    // Local development: VITE_FIREBASE_EMULATORS=true uses the emulators' default ports.
    ...(env.VITE_FIREBASE_EMULATORS === "true" ? { emulators: { auth: "http://127.0.0.1:9099", firestore: "127.0.0.1:8085", storage: "127.0.0.1:9199" } } : {}),
  };
  return config.apiKey && config.authDomain && config.projectId && config.appId ? (config as FirebaseWebConfig) : null;
}

export const firebaseConfig = readConfig();
export const firebaseConfigured = firebaseConfig !== null;

export type FirebaseServices = { app: FirebaseApp; auth: Auth; db: Firestore };
let services: Promise<FirebaseServices> | null = null;

/** Loads and initialises Firebase once. Rejects when Firebase isn't configured. */
export function getFirebase(): Promise<FirebaseServices> {
  if (!firebaseConfig) return Promise.reject(new Error("Firebase is not configured."));
  services ??= (async () => {
    const [{ initializeApp }, authModule, firestoreModule] = await Promise.all([
      import("firebase/app"),
      import("firebase/auth"),
      import("firebase/firestore"),
    ]);
    const { emulators, ...options } = firebaseConfig;
    const app = initializeApp(options);
    const auth = authModule.initializeAuth(app, {
      persistence: [authModule.indexedDBLocalPersistence, authModule.browserLocalPersistence],
      popupRedirectResolver: authModule.browserPopupRedirectResolver,
    });
    // Offline persistence: changes made offline sync when the connection returns, across tabs.
    const db = firestoreModule.initializeFirestore(app, {
      localCache: firestoreModule.persistentLocalCache({ tabManager: firestoreModule.persistentMultipleTabManager() }),
    });
    if (emulators?.auth) authModule.connectAuthEmulator(auth, emulators.auth, { disableWarnings: true });
    if (emulators?.firestore) {
      const [host, port] = emulators.firestore.split(":");
      firestoreModule.connectFirestoreEmulator(db, host, Number(port));
    }
    return { app, auth, db };
  })();
  return services;
}
