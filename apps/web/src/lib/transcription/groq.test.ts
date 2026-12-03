import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { createGroqProvider, segmentsToUtterances, vocabularyPrompt, whisperModels } from "./groq";
import { ProviderError } from "@/lib/pipeline/errors";

const opts = { track: "mic" as const, language: "en" as const, vocabulary: ["Adaeze", " MANDEXA "] };

describe("groq provider", () => {
  it("maps verbose_json segments to timed utterances, dropping empty text", () => {
    const u = segmentsToUtterances({
      segments: [
        { start: 1.25, end: 3.5, text: " Good morning everyone ", no_speech_prob: 0.01 },
        { start: 4, end: 5, text: "  " },
      ],
    });
    expect(u).toEqual([{ speaker: "", startMs: 1250, endMs: 3500, text: "Good morning everyone", noSpeechProb: 0.01 }]);
  });

  it("caps the vocabulary prompt at 40 terms", () => {
    expect(vocabularyPrompt([])).toBeUndefined();
    expect(vocabularyPrompt(Array.from({ length: 50 }, (_, i) => `t${i}`))?.split(", ")).toHaveLength(40);
  });

  it("sends the signed URL with the spec settings", async () => {
    const create = vi.fn().mockResolvedValue({ segments: [{ start: 0, end: 1, text: "Hi" }] });
    const p = createGroqProvider({ audio: { transcriptions: { create } } } as never);
    const res = await p.transcribe({ signedUrl: "https://example/a.webm", mimeType: "audio/webm" }, opts);
    expect(res).toEqual({ kind: "done", utterances: [{ speaker: "", startMs: 0, endMs: 1000, text: "Hi", noSpeechProb: undefined }] });
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({
        url: "https://example/a.webm",
        language: "en",
        response_format: "verbose_json",
        temperature: 0,
        prompt: "Adaeze, MANDEXA",
      }),
    );
  });

  it("turns HTTP 429 into rate_limited with retry-after", async () => {
    const create = vi.fn().mockRejectedValue({ status: 429, headers: new Headers({ "retry-after": "12" }) });
    const p = createGroqProvider({ audio: { transcriptions: { create } } } as never);
    await expect(p.transcribe({ signedUrl: "u", mimeType: "audio/webm" }, opts)).rejects.toMatchObject({
      code: "rate_limited",
      retryAfterMs: 12_000,
    });
  });

  it("tries the backup Whisper model once when the main one is rate-limited", async () => {
    const create = vi
      .fn()
      .mockRejectedValueOnce({ status: 429, headers: new Headers({ "retry-after": "60" }) })
      .mockResolvedValueOnce({ segments: [{ start: 0, end: 1, text: "Hi" }] });
    const p = createGroqProvider({ audio: { transcriptions: { create } } } as never);
    await expect(p.transcribe({ signedUrl: "u", mimeType: "audio/webm" }, opts)).resolves.toMatchObject({ kind: "done" });
    expect(create.mock.calls.map((c) => c[0].model)).toEqual(["whisper-large-v3", "whisper-large-v3-turbo"]);
  });

  it("does not switch models for errors other than rate limits", async () => {
    const create = vi.fn().mockRejectedValue({ status: 400, message: "bad audio" });
    const p = createGroqProvider({ audio: { transcriptions: { create } } } as never);
    await expect(p.transcribe({ signedUrl: "u", mimeType: "audio/webm" }, opts)).rejects.toMatchObject({ code: "provider_error" });
    expect(create).toHaveBeenCalledTimes(1);
  });

  it.each([
    [{}, ["whisper-large-v3", "whisper-large-v3-turbo"]],
    [{ GROQ_WHISPER_MODEL: "whisper-large-v3-turbo" }, ["whisper-large-v3-turbo", "whisper-large-v3"]],
    [{ GROQ_WHISPER_FALLBACK_MODEL: "none" }, ["whisper-large-v3"]],
  ])("picks Whisper models for %o", (env, expected) => {
    expect(whisperModels(env)).toEqual(expected);
  });

  it("rejects uploads over 25 MB as too_large", async () => {
    const p = createGroqProvider({ audio: { transcriptions: { create: vi.fn() } } } as never);
    const bytes = Buffer.alloc(25 * 1024 * 1024 + 1);
    await expect(p.transcribe({ signedUrl: "u", bytes, mimeType: "audio/webm" }, opts)).rejects.toBeInstanceOf(ProviderError);
  });
});
