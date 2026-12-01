import "server-only";

import { createPartFromUri, type GoogleGenAI, type Part } from "@google/genai";
import { GeminiTranscriptSchema } from "@aminute/shared";
import { geminiClient, geminiError, geminiModel, parseJson, toGeminiSchema } from "@/lib/ai/gemini-client";
import { ProviderError } from "@/lib/pipeline/errors";
import type { AudioInput, TranscribeOptions, TranscribeResult, TranscriptionProvider, Utterance } from "./types";

export const GEMINI_INLINE_MAX_BYTES = 15 * 1024 * 1024;

/** Spec 7.4. */
export function geminiTranscriptionPrompt(vocabulary: string[]): string {
  const terms = vocabulary.map((v) => v.trim()).filter(Boolean);
  return [
    "Transcribe this meeting audio exactly as spoken.",
    "Speakers may use Nigerian English, Nigerian Pidgin, and some Yoruba, Igbo or Hausa words.",
    "Write what is said; do not translate, summarise or correct grammar.",
    "Label speakers consistently as Speaker A, Speaker B, Speaker C... in order of first appearance.",
    "Start a new utterance whenever the speaker changes.",
    "Give each utterance's start time from the beginning of this audio as hh:mm:ss.",
    "Write [inaudible] for words you cannot make out. Do not include background noise or music.",
    `Names and terms that may appear: ${terms.length ? terms.join(", ") : "none"}.`,
    "Return JSON only, matching the schema.",
  ].join("\n");
}

/** "hh:mm:ss", "mm:ss" or "ss" (optionally with fractions) to ms; null if unreadable. */
export function clockToMs(value: string): number | null {
  const parts = value.trim().split(":");
  if (parts.length < 1 || parts.length > 3) return null;
  const nums = parts.map(Number);
  if (nums.some((n) => !Number.isFinite(n) || n < 0)) return null;
  const [h, m, s] = parts.length === 3 ? nums : parts.length === 2 ? [0, ...nums] : [0, 0, ...nums];
  return Math.round(((h ?? 0) * 3600 + (m ?? 0) * 60 + (s ?? 0)) * 1000);
}

/** Converts Gemini utterances to timed ones: endMs = next start, or the file duration for the last. */
export function toUtterances(raw: { speaker: string; start: string; text: string }[], durationMs?: number): Utterance[] {
  const timed = raw
    .map((u) => ({ speaker: u.speaker.trim(), startMs: clockToMs(u.start), text: u.text.trim() }))
    .filter((u): u is { speaker: string; startMs: number; text: string } => u.startMs !== null && u.text.length > 0)
    .sort((a, b) => a.startMs - b.startMs);
  return timed.map((u, i) => {
    const next = timed[i + 1]?.startMs;
    const fallbackEnd = u.startMs + Math.max(2000, u.text.split(/\s+/).length * 400);
    const endMs = next ?? (durationMs && durationMs > u.startMs ? durationMs : fallbackEnd);
    return { speaker: u.speaker, startMs: u.startMs, endMs: Math.max(endMs, u.startMs), text: u.text };
  });
}

/** Gemini's documented audio types: wav, mp3, aiff, aac, ogg, flac. */
const GEMINI_MIME: Record<string, string> = { "audio/mpeg": "audio/mp3", "audio/x-wav": "audio/wav", "audio/x-m4a": "audio/mp4" };

async function audioPart(ai: GoogleGenAI, audio: AudioInput): Promise<Part> {
  let bytes = audio.bytes;
  if (!bytes) {
    const res = await fetch(audio.signedUrl);
    if (!res.ok) throw new ProviderError("provider_error", undefined, "audio_download");
    bytes = Buffer.from(await res.arrayBuffer());
  }
  const base = (audio.mimeType.split(";")[0] ?? audio.mimeType).trim().toLowerCase();
  const mimeType = GEMINI_MIME[base] ?? base;
  if (bytes.length < GEMINI_INLINE_MAX_BYTES) {
    return { inlineData: { mimeType, data: bytes.toString("base64") } };
  }
  // Larger files go through the Files API and must be ACTIVE before use.
  let file = await ai.files.upload({ file: new Blob([new Uint8Array(bytes)], { type: mimeType }), config: { mimeType } });
  for (let i = 0; i < 30 && file.state === "PROCESSING" && file.name; i++) {
    await new Promise((r) => setTimeout(r, 2000));
    file = await ai.files.get({ name: file.name });
  }
  if (file.state !== "ACTIVE" || !file.uri) throw new ProviderError("provider_error", undefined, "file_not_active");
  return createPartFromUri(file.uri, file.mimeType ?? mimeType);
}

export function createGeminiTranscriber(client?: GoogleGenAI): TranscriptionProvider {
  return {
    name: "gemini",
    async transcribe(audio: AudioInput, opts: TranscribeOptions): Promise<TranscribeResult> {
      const ai = client ?? geminiClient();
      try {
        const part = await audioPart(ai, audio);
        const res = await ai.models.generateContent({
          model: geminiModel(),
          contents: [{ role: "user", parts: [part, { text: geminiTranscriptionPrompt(opts.vocabulary) }] }],
          config: {
            temperature: 0,
            responseMimeType: "application/json",
            responseJsonSchema: toGeminiSchema(GeminiTranscriptSchema),
          },
        });
        const parsed = parseJson(res.text, GeminiTranscriptSchema);
        if (!parsed) throw new ProviderError("invalid_output");
        return { kind: "done", utterances: toUtterances(parsed.utterances, audio.durationMs) };
      } catch (err) {
        throw geminiError(err);
      }
    },
  };
}
