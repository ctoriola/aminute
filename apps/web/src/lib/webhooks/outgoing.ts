import { createHmac } from "node:crypto";

export const SIGNATURE_HEADER = "X-AMinute-Signature";

/** "sha256=<hex HMAC-SHA256 of the raw body>" with the user's webhook secret. */
export function signBody(body: string, secret: string): string {
  return `sha256=${createHmac("sha256", secret).update(body).digest("hex")}`;
}

/** Refuses non-https URLs and obvious internal hosts. */
export function isAllowedWebhookUrl(raw: string): boolean {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return false;
  }
  if (url.protocol !== "https:") return false;
  const host = url.hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local") || host.endsWith(".internal")) return false;
  if (/^(127\.|10\.|192\.168\.|169\.254\.|0\.)/.test(host) || /^172\.(1[6-9]|2\d|3[01])\./.test(host)) return false;
  if (host === "::1" || host.startsWith("fc") || host.startsWith("fd") || host.startsWith("fe80")) return false;
  return true;
}

export type WebhookPayload = {
  event: "meeting.ready";
  sent_at: string;
  meeting: Record<string, unknown>;
  output: unknown;
  action_items: unknown[];
};

/** POSTs the payload, signed, with a 10-second timeout. Throws on failure (callers log, never fail the meeting). */
export async function sendOutgoingWebhook(url: string, secret: string, payload: WebhookPayload, fetchImpl = fetch): Promise<void> {
  if (!isAllowedWebhookUrl(url)) throw new Error("webhook_url_not_allowed");
  const body = JSON.stringify(payload);
  const res = await fetchImpl(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", [SIGNATURE_HEADER]: signBody(body, secret), "User-Agent": "AMinute-Webhook/1" },
    body,
    redirect: "error",
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new Error(`webhook_http_${res.status}`);
}
