import { getApp, getApps, initializeApp } from "firebase/app";
import { connectAuthEmulator, indexedDBLocalPersistence, initializeAuth, type Auth } from "firebase/auth/web-extension";
import { FIREBASE_CONFIG, USE_EMULATORS } from "./config";

let auth: Auth | null = null;

/**
 * Firebase Auth for extension pages (popup, offscreen, permission). The web-extension build has no remotely
 * hosted code; IndexedDB persistence keeps the session across popup closes and Chrome restarts (P5.3).
 */
export function extAuth(): Auth {
  if (auth) return auth;
  const app = getApps().length ? getApp() : initializeApp(FIREBASE_CONFIG);
  auth = initializeAuth(app, { persistence: indexedDBLocalPersistence });
  if (USE_EMULATORS) connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
  return auth;
}

/** Waits for Firebase to restore the saved session. */
export async function currentUser() {
  const a = extAuth();
  await a.authStateReady();
  return a.currentUser;
}
