import { describe, expect, it } from "vitest";
import { providerErrorFromStatus, safeDetail } from "./errors";

describe("safeDetail", () => {
  it("removes URLs, keys and tokens", () => {
    const d = safeDetail('fetch failed for https://b.s3.backblazeb2.com/x?X-Amz-Signature=abc key=AIzaSyAAAAAAAAAAAA token=gsk_1234567890');
    expect(d).not.toContain("backblazeb2");
    expect(d).not.toContain("AIzaSy");
    expect(d).not.toContain("gsk_1234567890");
  });

  it("keeps the status and the provider message", () => {
    expect(providerErrorFromStatus(404, null, "models/gemini-x is not found").detail).toBe("http_404 models/gemini-x is not found");
  });
});

describe("transient errors", () => {
  it("maps 5xx to unavailable", () => {
    expect(providerErrorFromStatus(503, null, "high demand").code).toBe("unavailable");
    expect(providerErrorFromStatus(500, null).code).toBe("unavailable");
    expect(providerErrorFromStatus(400, null).code).toBe("provider_error");
  });
});
