import { describe, expect, it } from "vitest";
import { jaccard, mergeTracks, trackLabel, type TranscribedFile } from "./merge";

const u = (startMs: number, endMs: number, text: string, speaker = "") => ({ speaker, startMs, endMs, text });

describe("trackLabel", () => {
  it("applies track labels", () => {
    expect(trackLabel("mic", "")).toBe("Me");
    expect(trackLabel("tab", "")).toBe("Remote");
    expect(trackLabel("tab", "Speaker B")).toBe("Remote B");
    expect(trackLabel("single", "")).toBe("Speaker");
    expect(trackLabel("single", "speaker c")).toBe("Speaker C");
  });
});

describe("mergeTracks", () => {
  const files: TranscribedFile[] = [
    {
      track: "mic", segment: 0, offsetMs: 0, provider: "groq",
      utterances: [
        u(1000, 3000, "Good morning everyone, make we start"),
        // echo of the remote line below, picked up by the mic
        u(5200, 8000, "we need the budget by Friday please"),
        u(20_000, 21_000, "Thank you."), // isolated Whisper hallucination
      ],
    },
    {
      track: "tab", segment: 0, offsetMs: 0, provider: "groq",
      utterances: [u(4000, 7000, "We need the budget by Friday, please."), u(7500, 9000, "And the slides too.")],
    },
    {
      track: "mic", segment: 1, offsetMs: 1_800_000, provider: "groq",
      utterances: [u(500, 2000, "Second segment starts here")],
    },
  ];

  const out = mergeTracks(files);

  it("removes the echo line and the hallucination", () => {
    expect(out.some((l) => l.speaker === "Me" && /budget/i.test(l.text))).toBe(false);
    expect(out.some((l) => l.text === "Thank you.")).toBe(false);
  });

  it("orders by time, applies offsets and merges consecutive lines per speaker", () => {
    expect(out).toEqual([
      { speaker: "Me", track: "mic", startMs: 1000, endMs: 3000, text: "Good morning everyone, make we start" },
      { speaker: "Remote", track: "tab", startMs: 4000, endMs: 9000, text: "We need the budget by Friday, please. And the slides too." },
      { speaker: "Me", track: "mic", startMs: 1_800_500, endMs: 1_802_000, text: "Second segment starts here" },
    ]);
  });

  it("keeps a short Me reply even if a remote line overlaps", () => {
    const out2 = mergeTracks([
      { track: "mic", segment: 0, offsetMs: 0, provider: "groq", utterances: [u(1000, 1500, "Yes, Friday works")] },
      { track: "tab", segment: 0, offsetMs: 0, provider: "groq", utterances: [u(0, 2000, "Does Friday work for you")] },
    ]);
    expect(out2.map((l) => l.speaker)).toEqual(["Remote", "Me"]);
  });

  it("measures word overlap", () => {
    expect(jaccard("a b c d", "a b c d")).toBe(1);
    expect(jaccard("a b", "c d")).toBe(0);
  });
});
