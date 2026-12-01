import { beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { assertOwnKey, normaliseEndpoint, signedGetUrl, signedPutUrl } from "./b2";

describe("b2 storage", () => {
  beforeEach(() => {
    process.env.B2_S3_ENDPOINT = "https://s3.eu-central-003.backblazeb2.com";
    process.env.B2_BUCKET = "aminute-recordings";
    process.env.B2_KEY_ID = "keyid";
    process.env.B2_APPLICATION_KEY = "secret";
  });

  it("accepts the endpoint in the forms people paste", () => {
    const want = { endpoint: "https://s3.eu-central-003.backblazeb2.com", region: "eu-central-003" };
    expect(normaliseEndpoint("s3.eu-central-003.backblazeb2.com")).toEqual(want);
    expect(normaliseEndpoint(" https://s3.eu-central-003.backblazeb2.com/ ")).toEqual(want);
    expect(normaliseEndpoint("https://aminute-recordings.s3.eu-central-003.backblazeb2.com")).toEqual(want);
    expect(normaliseEndpoint("aminute-recordings")).toBeNull();
  });

  it("only accepts keys in the caller's folder with the spec layout", () => {
    expect(() => assertOwnKey("u1", "u1/m1/mic-0.webm")).not.toThrow();
    expect(() => assertOwnKey("u1", "u1/m1/single-0.m4a")).not.toThrow();
    expect(() => assertOwnKey("u1", "u2/m1/mic-0.webm")).toThrow();
    expect(() => assertOwnKey("u1", "u1/../u2/m1/mic-0.webm")).toThrow();
    expect(() => assertOwnKey("u1", "u1/m1/video-0.webm")).toThrow();
  });

  it("presigns GET for 1 hour and PUT with the content type, without checksum headers", async () => {
    const get = new URL(await signedGetUrl("u1/m1/mic-0.webm"));
    expect(get.host).toBe("aminute-recordings.s3.eu-central-003.backblazeb2.com");
    expect(get.searchParams.get("X-Amz-Expires")).toBe("3600");
    const put = new URL(await signedPutUrl("u1/m1/mic-0.webm", "audio/webm"));
    expect(put.searchParams.get("X-Amz-Expires")).toBe("900");
    expect(put.searchParams.get("X-Amz-SignedHeaders")).toContain("content-type");
    expect(put.search).not.toContain("checksum");
  });
});
