export type ProviderErrorCode = "rate_limited" | "refused" | "invalid_output" | "too_large" | "provider_error";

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

/** Maps an HTTP status from a provider to a ProviderError. */
export function providerErrorFromStatus(status: number, retryAfterHeader?: string | null): ProviderError {
  if (status === 429) {
    const secs = Number(retryAfterHeader);
    return new ProviderError("rate_limited", Number.isFinite(secs) && secs > 0 ? secs * 1000 : 60_000);
  }
  if (status === 413) return new ProviderError("too_large");
  return new ProviderError("provider_error", undefined, `http_${status}`);
}
