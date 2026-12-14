import { useSyncExternalStore } from "react";
import type { User } from "firebase/auth";
import { firebaseConfigured, getFirebase } from "./firebase";

/**
 * Account state. "disabled" means Firebase isn't configured on this deployment, so everyone
 * uses guest mode. "loading" is the moment before Firebase restores a saved session.
 */
export type AccountUser = {
  uid: string;
  email: string | null;
  displayName: string | null;
  emailVerified: boolean;
  /** "password", "google.com", ... */
  providers: string[];
};
export type AuthState =
  | { status: "disabled" | "loading" | "signed-out"; user: null }
  | { status: "signed-in"; user: AccountUser };

let state: AuthState = { status: firebaseConfigured ? "loading" : "disabled", user: null };
const listeners = new Set<() => void>();
let started = false;

function toAccount(user: User): AccountUser {
  return {
    uid: user.uid,
    email: user.email,
    displayName: user.displayName,
    emailVerified: user.emailVerified,
    providers: user.providerData.map((provider) => provider.providerId),
  };
}

function setState(next: AuthState) {
  state = next;
  listeners.forEach((listener) => listener());
}

/** Starts watching the Firebase session (once). Safe to call when Firebase is off. */
export function startAuth() {
  if (started || !firebaseConfigured) return;
  started = true;
  getFirebase()
    .then(async ({ auth }) => {
      const { onIdTokenChanged } = await import("firebase/auth");
      onIdTokenChanged(auth, (user) => setState(user ? { status: "signed-in", user: toAccount(user) } : { status: "signed-out", user: null }));
    })
    .catch(() => setState({ status: "disabled", user: null }));
}

/** Resolves once Firebase has restored (or ruled out) a saved session. Immediate for guests. */
export function whenAuthReady(): Promise<AuthState> {
  if (state.status !== "loading") return Promise.resolve(state);
  return new Promise((resolve) => {
    const unsubscribe = subscribeAuth(() => {
      if (state.status === "loading") return;
      unsubscribe();
      resolve(state);
    });
  });
}

export function getAuthState() {
  return state;
}

export function subscribeAuth(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

export function useAuth(): AuthState {
  return useSyncExternalStore(subscribeAuth, getAuthState, getAuthState);
}

/** The current Firebase ID token (refreshed when close to expiry), or null for guests. */
export async function getIdToken(forceRefresh = false): Promise<string | null> {
  if (state.status !== "signed-in") return null;
  const { auth } = await getFirebase();
  return auth.currentUser ? auth.currentUser.getIdToken(forceRefresh) : null;
}

async function refreshUser() {
  const { auth } = await getFirebase();
  if (!auth.currentUser) return;
  await auth.currentUser.reload();
  setState({ status: "signed-in", user: toAccount(auth.currentUser) });
}

export async function signUp(email: string, password: string, displayName: string) {
  const { auth } = await getFirebase();
  const { createUserWithEmailAndPassword, updateProfile, sendEmailVerification } = await import("firebase/auth");
  const credential = await createUserWithEmailAndPassword(auth, email.trim(), password);
  if (displayName.trim()) await updateProfile(credential.user, { displayName: displayName.trim() });
  await sendEmailVerification(credential.user).catch(() => undefined);
  await refreshUser();
}

export async function signIn(email: string, password: string) {
  const { auth } = await getFirebase();
  const { signInWithEmailAndPassword } = await import("firebase/auth");
  await signInWithEmailAndPassword(auth, email.trim(), password);
}

/** Google sign-in in a popup; falls back to a full-page redirect when popups are blocked. */
export async function signInWithGoogle() {
  const { auth } = await getFirebase();
  const { GoogleAuthProvider, signInWithPopup, signInWithRedirect } = await import("firebase/auth");
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: "select_account" });
  try {
    await signInWithPopup(auth, provider);
  } catch (error) {
    if (authErrorCode(error) === "auth/popup-blocked") await signInWithRedirect(auth, provider);
    else throw error;
  }
}

export async function sendPasswordReset(email: string) {
  const { auth } = await getFirebase();
  const { sendPasswordResetEmail } = await import("firebase/auth");
  await sendPasswordResetEmail(auth, email.trim());
}

export async function resendVerification() {
  const { auth } = await getFirebase();
  const { sendEmailVerification } = await import("firebase/auth");
  if (auth.currentUser) await sendEmailVerification(auth.currentUser);
}

/** Re-reads the account (e.g. after the person verifies their email in another tab). */
export const reloadAccount = refreshUser;

export async function signOutAccount() {
  const { auth } = await getFirebase();
  const { signOut } = await import("firebase/auth");
  await signOut(auth);
}

export function authErrorCode(error: unknown): string {
  return typeof error === "object" && error && "code" in error ? String((error as { code: unknown }).code) : "";
}

/** Friendly, non-technical messages for Firebase Auth errors. Returns English; callers translate. */
export function authErrorMessage(error: unknown): string {
  switch (authErrorCode(error)) {
    case "auth/invalid-credential":
    case "auth/wrong-password":
    case "auth/user-not-found":
    case "auth/invalid-login-credentials":
      return "That email and password don’t match. Check them, or reset your password.";
    case "auth/email-already-in-use":
      return "There’s already an account with this email. Try logging in instead.";
    case "auth/invalid-email":
      return "That doesn’t look like an email address.";
    case "auth/weak-password":
      return "Choose a password with at least 8 characters.";
    case "auth/too-many-requests":
      return "Too many attempts. Wait a few minutes and try again.";
    case "auth/network-request-failed":
      return "We couldn’t reach the sign-in service. Check your connection and try again.";
    case "auth/popup-closed-by-user":
    case "auth/cancelled-popup-request":
      return "The Google window was closed before signing in finished.";
    case "auth/requires-recent-login":
      return "For your security, please log in again and then retry.";
    case "auth/missing-password":
      return "Enter your current password to confirm it’s you.";
    case "auth/operation-not-allowed":
      return "This sign-in method isn’t switched on for Manasika yet.";
    case "auth/unauthorized-domain":
      return "Sign-in isn’t allowed from this web address yet.";
    default:
      return "Something went wrong. Please try again.";
  }
}

/** Confirms it's really the account holder before a sensitive change (Firebase requires a recent login). */
async function reauthenticate(currentPassword?: string) {
  const { auth } = await getFirebase();
  const user = auth.currentUser;
  if (!user) throw Object.assign(new Error("Not signed in"), { code: "auth/requires-recent-login" });
  const { EmailAuthProvider, GoogleAuthProvider, reauthenticateWithCredential, reauthenticateWithPopup } = await import("firebase/auth");
  if (user.providerData.some((provider) => provider.providerId === "password")) {
    if (!currentPassword) throw Object.assign(new Error("Password needed"), { code: "auth/missing-password" });
    await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email ?? "", currentPassword));
  } else {
    await reauthenticateWithPopup(user, new GoogleAuthProvider());
  }
  return user;
}

export async function updateDisplayName(displayName: string) {
  const { auth } = await getFirebase();
  const { updateProfile } = await import("firebase/auth");
  if (!auth.currentUser) return;
  await updateProfile(auth.currentUser, { displayName: displayName.trim() });
  await refreshUser();
}

/** Sends a confirmation link to the new address; the email changes once it's clicked. */
export async function changeEmail(newEmail: string, currentPassword: string) {
  const user = await reauthenticate(currentPassword);
  const { verifyBeforeUpdateEmail } = await import("firebase/auth");
  await verifyBeforeUpdateEmail(user, newEmail.trim());
}

export async function changePassword(currentPassword: string, newPassword: string) {
  const user = await reauthenticate(currentPassword);
  const { updatePassword } = await import("firebase/auth");
  await updatePassword(user, newPassword);
}

/**
 * Deletes the account: synced data in Firestore, the creative archive on the API, then the
 * Firebase user. `removeServerData` runs after re-authentication, before the user is deleted.
 */
export async function deleteAccount(currentPassword: string | undefined, removeServerData: (uid: string, idToken: string) => Promise<void>) {
  const user = await reauthenticate(currentPassword);
  await removeServerData(user.uid, await user.getIdToken(true));
  await user.delete();
}
