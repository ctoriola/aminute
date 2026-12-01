import { beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { setBucketCorsNative } from "./b2";

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

describe("setBucketCorsNative", () => {
  beforeEach(() => {
    process.env.B2_KEY_ID = "kid";
    process.env.B2_APPLICATION_KEY = "kkey";
    process.env.B2_BUCKET = "aminute-recordings";
  });

  it("reports a bucket-only key without writeBuckets", async () => {
    const f = vi.fn().mockResolvedValueOnce(json({ accountId: "a", authorizationToken: "t", apiUrl: "https://api.b2", allowed: { bucketId: "b1", bucketName: "aminute-recordings", capabilities: ["readFiles", "writeFiles"] } }));
    expect(await setBucketCorsNative(["https://aminute-web.vercel.app"], f)).toBe("missing_writeBuckets");
    expect(f).toHaveBeenCalledTimes(1);
  });

  it("looks up the bucket and sets an upload CORS rule", async () => {
    const f = vi
      .fn()
      .mockResolvedValueOnce(json({ accountId: "a", authorizationToken: "t", apiUrl: "https://api.b2", allowed: { bucketId: null, bucketName: null, capabilities: ["writeBuckets", "listBuckets"] } }))
      .mockResolvedValueOnce(json({ buckets: [{ bucketId: "b1" }] }))
      .mockResolvedValueOnce(json({ bucketId: "b1" }));
    expect(await setBucketCorsNative(["https://aminute-web.vercel.app"], f)).toBe("ok");
    expect(f.mock.calls[0]![1].headers.Authorization).toBe(`Basic ${Buffer.from("kid:kkey").toString("base64")}`);
    const update = JSON.parse(f.mock.calls[2]![1].body);
    expect(f.mock.calls[2]![0]).toBe("https://api.b2/b2api/v2/b2_update_bucket");
    expect(update).toMatchObject({ accountId: "a", bucketId: "b1" });
    expect(update.corsRules[0]).toMatchObject({ allowedOrigins: ["https://aminute-web.vercel.app"], allowedOperations: ["s3_put", "s3_get", "s3_head"] });
  });

  it("returns the failing step on an HTTP error", async () => {
    const f = vi.fn().mockResolvedValueOnce(json({}, 401));
    expect(await setBucketCorsNative(["x"], f)).toBe("authorize_http_401");
  });
});
