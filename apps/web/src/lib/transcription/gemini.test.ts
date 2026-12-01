import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { MinutesOutputSchema } from "@aminute/shared";
import { clockToMs, createGeminiTranscriber, geminiTranscriptionPrompt, toUtterances } from "./gemini";
import { createGeminiSummariser } from "@/lib/ai/gemini";
import { toGeminiSchema } from "@/lib/ai/gemini-client";

const opts = { track: "single" as const, language: "en" as const, vocabulary: ["Tunde"] };

describe("gemini transcription", () => {
  it("parses clock times", () => {
    expect(clockToMs("00:01:05")).toBe(65_000);
    expect(clockToMs("01:00:00")).toBe(3_600_000);
    expect(clockToMs("02:03")).toBe(123_000);
    expect(clockToMs("7.5")).toBe(7_500);
    expect(clockToMs("aa:bb")).toBeNull();
  });

  it("sets endMs from the next start and the file duration", () => {
    const u = toUtterances(
      [
        { speaker: "Speaker B", start: "00:00:10", text: "Yes o" },
        { speaker: "Speaker A", start: "00:00:02", text: "Good morning" },
        { speaker: "Speaker A", start: "bad", text: "dropped" },
      ],
      15_000,
    );
    expect(u).toEqual([
      { speaker: "Speaker A", startMs: 2000, endMs: 10_000, text: "Good morning" },
      { speaker: "Speaker B", startMs: 10_000, endMs: 15_000, text: "Yes o" },
    ]);
  });

  it("includes the vocabulary in the prompt", () => {
    expect(geminiTranscriptionPrompt(["Tunde", "Ikeja"])).toContain("Names and terms that may appear: Tunde, Ikeja.");
    expect(geminiTranscriptionPrompt([])).toContain("may appear: none.");
  });

  it("sends small files inline with a JSON schema and returns utterances", async () => {
    const generateContent = vi.fn().mockResolvedValue({
      text: JSON.stringify({ utterances: [{ speaker: "Speaker A", start: "00:00:01", text: "Hello" }] }),
    });
    const p = createGeminiTranscriber({ models: { generateContent } } as never);
    const res = await p.transcribe({ signedUrl: "u", bytes: Buffer.from("abc"), mimeType: "audio/webm;codecs=opus", durationMs: 4000 }, opts);
    expect(res).toEqual({ kind: "done", utterances: [{ speaker: "Speaker A", startMs: 1000, endMs: 4000, text: "Hello" }] });
    const call = generateContent.mock.calls[0]![0];
    expect(call.contents[0].parts[0].inlineData).toEqual({ mimeType: "audio/webm", data: Buffer.from("abc").toString("base64") });
    expect(call.config.responseMimeType).toBe("application/json");
  });

  it("reports invalid JSON as invalid_output and 429 as rate_limited", async () => {
    const bad = createGeminiTranscriber({ models: { generateContent: vi.fn().mockResolvedValue({ text: "not json" }) } } as never);
    await expect(bad.transcribe({ signedUrl: "u", bytes: Buffer.from("a"), mimeType: "audio/webm" }, opts)).rejects.toMatchObject({ code: "invalid_output" });
    const limited = createGeminiTranscriber({ models: { generateContent: vi.fn().mockRejectedValue({ status: 429 }) } } as never);
    await expect(limited.transcribe({ signedUrl: "u", bytes: Buffer.from("a"), mimeType: "audio/webm" }, opts)).rejects.toMatchObject({ code: "rate_limited" });
  });
});

const validOutput = {
  title: "Weekly sync", meeting_type: "internal", summary: "The team met.", attendees: [], highlights: ["One"],
  minutes: [], decisions: [], action_items: [], open_questions: [], next_meeting: null, uncertainties: [], language_note: null,
};

describe("gemini summary", () => {
  it("builds a schema without $schema or additionalProperties", () => {
    const s = JSON.stringify(toGeminiSchema(MinutesOutputSchema));
    expect(s).not.toContain("$schema");
    expect(s).not.toContain("additionalProperties");
    expect(s).toContain("action_items");
  });

  it("retries once on invalid JSON, then returns validated output and tokens", async () => {
    const generateContent = vi
      .fn()
      .mockResolvedValueOnce({ text: "{oops" })
      .mockResolvedValueOnce({ text: JSON.stringify(validOutput), usageMetadata: { promptTokenCount: 100, candidatesTokenCount: 50 } });
    const p = createGeminiSummariser({ models: { generateContent } } as never);
    const res = await p.summarise({ system: "s", user: "u" });
    expect(res.output.title).toBe("Weekly sync");
    expect(res.inputTokens).toBe(100);
    expect(generateContent).toHaveBeenCalledTimes(2);
  });

  it("gives up after two invalid answers", async () => {
    const p = createGeminiSummariser({ models: { generateContent: vi.fn().mockResolvedValue({ text: "{}" }) } } as never);
    await expect(p.summarise({ system: "s", user: "u" })).rejects.toMatchObject({ code: "invalid_output" });
  });
});
