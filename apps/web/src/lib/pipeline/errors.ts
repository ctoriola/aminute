/** "unavailable" = the provider is temporarily busy or down (HTTP 5xx): retry later, like a rate limit. */
export type ProviderErrorCode = "rate_limited" | "unavailable" | "refused" | "invalid_output" | "too_large" | "provider_error";

/** Thrown by every provider; advance() decides what to do (spec 7.2). Never include user content. */
export class ProviderError extends Error {
  constructor(
    public code: ProviderErrorCode,
    public retryAfterMs?: number,
    public detail?: string,
  ) {
    super(code);
    this.name = "ProviderError";
  }
}

/** A short, log-safe version of a provider's error message: no URLs, keys or tokens. */
export function safeDetail(message: unknown, max = 160): string {
  return String(message ?? "")
    .replace(/https?:\/\/\S+/g, "<url>")
    .replace(/(key|token|signature|credential)=[^&\s"]+/gi, "$1=<redacted>")
    .replace(/\b(AIza|gsk_|sk-)[A-Za-z0-9_-]{8,}/g, "<redacted>")
    .replace(/\s+/g, " ")
    .slice(0, max);
}

/** Maps an HTTP status from a provider to a ProviderError. */
export function providerErrorFromStatus(status: number, retryAfterHeader?: string | null, message?: unknown): ProviderError {
  const detail = `http_${status}${message ? ` ${safeDetail(message)}` : ""}`;
  if (status === 429) {
    const secs = Number(retryAfterHeader);
    return new ProviderError("rate_limited", Number.isFinite(secs) && secs > 0 ? secs * 1000 : 60_000, detail);
  }
  if (status === 413) return new ProviderError("too_large", undefined, detail);
  if (status === 500 || status === 502 || status === 503 || status === 504) {
    return new ProviderError("unavailable", 30_000, detail);
  }
  return new ProviderError("provider_error", undefined, detail);
}

/** Errors worth retrying later without counting as a failure. */
export function isTransient(err: ProviderError): boolean {
  return err.code === "rate_limited" || err.code === "unavailable";
}
