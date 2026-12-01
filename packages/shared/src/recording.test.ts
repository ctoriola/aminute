import { describe, expect, it } from "vitest";
import { baseMimeType, pickMimeType } from "./recording/mime";

describe("recording mime", () => {
  it("prefers MP4 for single tracks and WebM for mic/tab when both are supported", () => {
    const all = () => true;
    expect(pickMimeType("single", all)).toBe("audio/mp4;codecs=mp4a.40.2");
    expect(pickMimeType("mic", all)).toBe("audio/webm;codecs=opus");
  });

  it("falls back to whatever the browser supports", () => {
    const webmOnly = (t: string) => t.startsWith("audio/webm");
    expect(pickMimeType("single", webmOnly)).toBe("audio/webm;codecs=opus");
    expect(pickMimeType("tab", () => false)).toBeNull();
    expect(baseMimeType("audio/webm;codecs=opus")).toBe("audio/webm");
  });
});
