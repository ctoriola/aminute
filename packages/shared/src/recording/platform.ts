import type { Platform } from "../firestore";

/** Meeting platform and host name from a tab URL (host only, never the full URL) (P6.15). */
export function platformFromUrl(url: string | undefined | null): { platform: Platform; sourceHost: string } | null {
  if (!url) return null;
  let host: string;
  try {
    const u = new URL(url);
    if (u.protocol !== "https:" && u.protocol !== "http:") return null;
    host = u.hostname.toLowerCase();
  } catch {
    return null;
  }
  const is = (domain: string) => host === domain || host.endsWith(`.${domain}`);
  if (host === "meet.google.com") return { platform: "google_meet", sourceHost: host };
  if (is("zoom.us")) return { platform: "zoom", sourceHost: host };
  if (host === "teams.microsoft.com" || host === "teams.live.com" || is("teams.microsoft.com")) return { platform: "teams", sourceHost: host };
  if (is("webex.com")) return { platform: "webex", sourceHost: host };
  return { platform: "other", sourceHost: host };
}
