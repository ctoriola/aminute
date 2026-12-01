import { describe, expect, it } from "vitest";
import { cleanWhisper } from "./cleanup";

const u = (startMs: number, text: string, noSpeechProb = 0.01) => ({ speaker: "", startMs, endMs: startMs + 1500, text, noSpeechProb });

describe("cleanWhisper", () => {
  it("a silent mic segment produces no 'Thank you.' lines", () => {
    expect(cleanWhisper([u(10_000, "Thank you."), u(60_000, "Thanks for watching!"), u(120_000, "Bye.")])).toEqual([]);
  });

  it("drops segments Whisper marks as probably silent", () => {
    expect(cleanWhisper([u(0, "We should ship on Friday", 0.9)])).toEqual([]);
  });

  it("keeps a real 'Thank you' said in conversation", () => {
    const lines = [u(0, "Can you send the report today?"), u(2000, "Thank you."), u(4000, "Okay I will send it")];
    expect(cleanWhisper(lines).map((l) => l.text)).toEqual(["Can you send the report today?", "Thank you.", "Okay I will send it"]);
  });

  it("keeps longer lines even if they start with a known phrase", () => {
    expect(cleanWhisper([u(0, "Thank you all for coming today")])).toHaveLength(1);
  });
});
