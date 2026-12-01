/** Public build-time settings (never secrets). */
export const APP_URL = (import.meta.env.VITE_APP_URL || "https://aminute-web.vercel.app").replace(/\/+$/, "");
export const USE_EMULATORS = import.meta.env.VITE_USE_FIREBASE_EMULATORS === "true";
export const FIREBASE_CONFIG = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};
