import { describe, expect, it } from "vitest";
import { baseMimeType, pickMimeType } from "./recording/mime";

describe("recording mime", () => {
  it("prefers AAC in MP4 for every track when it is supported", () => {
    const all = () => true;
    for (const track of ["single", "mic", "tab"] as const) expect(pickMimeType(track, all)).toBe("audio/mp4;codecs=mp4a.40.2");
  });

  it("prefers WebM/Opus over an MP4 with no named codec", () => {
    const noAac = (t: string) => t !== "audio/mp4;codecs=mp4a.40.2";
    expect(pickMimeType("tab", noAac)).toBe("audio/webm;codecs=opus");
    expect(pickMimeType("mic", (t) => t === "audio/mp4")).toBe("audio/mp4");
  });

  it("falls back to whatever the browser supports", () => {
    const webmOnly = (t: string) => t.startsWith("audio/webm");
    expect(pickMimeType("single", webmOnly)).toBe("audio/webm;codecs=opus");
    expect(pickMimeType("tab", () => false)).toBeNull();
    expect(baseMimeType("audio/webm;codecs=opus")).toBe("audio/webm");
  });
});
