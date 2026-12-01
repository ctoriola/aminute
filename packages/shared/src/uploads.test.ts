import { describe, expect, it } from "vitest";
import { AUDIO_TYPES, audioExt, extFromContentType } from "./uploads";

describe("uploads", () => {
  it("accepts the spec's audio types by name or type", () => {
    expect(audioExt("Meeting.MP3", "")).toBe("mp3");
    expect(audioExt("voice-note", "audio/x-m4a")).toBe("m4a");
    expect(audioExt("rec.webm", "video/webm")).toBe("webm");
    expect(audioExt("doc.pdf", "application/pdf")).toBeNull();
    expect(AUDIO_TYPES[extFromContentType("audio/webm;codecs=opus")!]).toBe("audio/webm");
  });
});
