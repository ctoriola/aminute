import { describe, expect, it } from "vitest";
import { formatTranscript, msToClock } from "./formatTranscript";

describe("formatTranscript", () => {
  it("formats times", () => {
    expect(msToClock(5_000)).toBe("00:00:05");
    expect(msToClock(3_725_999)).toBe("01:02:05");
  });

  it("writes one line per utterance with names from the speaker map", () => {
    const text = formatTranscript(
      [
        { speaker: "Me", track: "mic", startMs: 5000, endMs: 6000, text: "Good morning everyone" },
        { speaker: "Remote A", track: "tab", startMs: 12_000, endMs: 13_000, text: "Morning" },
        { speaker: "Remote B", track: "tab", startMs: 14_000, endMs: 15_000, text: "Hi" },
      ],
      { Me: "Charles", "Remote A": "Tunde", "Remote B": " " },
    );
    expect(text).toBe("[00:00:05] Charles: Good morning everyone\n[00:00:12] Tunde: Morning\n[00:00:14] Remote B: Hi");
  });
});
