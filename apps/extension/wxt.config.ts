import { readFileSync } from "node:fs";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "wxt";
import { APP_NAME } from "@aminute/shared";

/**
 * Development builds carry a fixed public key so the unpacked extension keeps the same ID
 * (kjfmcpehbfpifhgkkkjdfefgphapmoce); put chrome-extension://<id> in EXTENSION_ORIGINS (P5.2).
 * Store builds (STORE_BUILD=true) leave it out: the Chrome Web Store assigns its own ID (P9.3).
 */
const devKey = process.env.STORE_BUILD === "true" ? undefined : readFileSync(new URL("./dev-public-key.txt", import.meta.url), "utf8").trim();

const appUrl = (process.env.VITE_APP_URL || "https://aminute-web.vercel.app").replace(/\/+$/, "");

export default defineConfig({
  modules: ["@wxt-dev/module-react"],
  vite: () => ({ plugins: [tailwindcss()] }),
  manifest: {
    name: APP_NAME,
    description: "Record online and in-person meetings, then get minutes, highlights and action points.",
    minimum_chrome_version: "116",
    ...(devKey ? { key: devKey } : {}),
    permissions: ["tabCapture", "offscreen", "storage", "unlimitedStorage", "alarms", "activeTab"],
    // The API, and direct uploads to the recordings bucket (no bucket CORS needed with host access).
    host_permissions: [`${appUrl}/*`, "https://*.backblazeb2.com/*"],
    action: { default_title: APP_NAME },
  },
});
