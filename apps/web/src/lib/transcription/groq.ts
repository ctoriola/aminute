import "server-only";

import Groq, { toFile } from "groq-sdk";
import { z } from "zod";
import { ProviderError, providerErrorFromStatus, safeDetail } from "@/lib/pipeline/errors";
import type { AudioInput, TranscribeOptions, TranscribeResult, TranscriptionProvider, Utterance } from "./types";

export const GROQ_MAX_UPLOAD_BYTES = 25 * 1024 * 1024;
const MAX_PROMPT_TERMS = 40;

const VerboseJson = z.object({
  segments: z
    .array(
      z.object({
        start: z.number(),
        end: z.number(),
        text: z.string(),
        no_speech_prob: z.number().optional(),
      }),
    )
    .default([]),
});

/** Whisper reads the prompt as context; we pass names and terms only (spec 7.3). */
export function vocabularyPrompt(vocabulary: string[]): string | undefined {
  const terms = vocabulary.map((v) => v.trim()).filter(Boolean).slice(0, MAX_PROMPT_TERMS);
  return terms.length ? terms.join(", ") : undefined;
}

/** Maps Whisper verbose_json segments to utterances. Speaker is left empty; merge applies track labels. */
export function segmentsToUtterances(json: unknown): Utterance[] {
  const parsed = VerboseJson.safeParse(json);
  if (!parsed.success) throw new ProviderError("invalid_output");
  return parsed.data.segments
    .map((s) => ({
      speaker: "",
      startMs: Math.round(s.start * 1000),
      endMs: Math.round(s.end * 1000),
      text: s.text.trim(),
      noSpeechProb: s.no_speech_prob,
    }))
    .filter((u) => u.text.length > 0);
}

type GroqLike = Pick<Groq, "audio">;

export function createGroqProvider(client?: GroqLike): TranscriptionProvider {
  const groq = () => client ?? new Groq({ apiKey: process.env.GROQ_API_KEY });
  return {
    name: "groq",
    async transcribe(audio: AudioInput, opts: TranscribeOptions): Promise<TranscribeResult> {
      if (audio.bytes && audio.bytes.length > GROQ_MAX_UPLOAD_BYTES) throw new ProviderError("too_large");
      const common = {
        model: process.env.GROQ_WHISPER_MODEL || "whisper-large-v3",
        language: opts.language,
        response_format: "verbose_json" as const,
        temperature: 0,
        prompt: vocabularyPrompt(opts.vocabulary),
      };
      try {
        const res = audio.bytes
          ? await groq().audio.transcriptions.create({
              ...common,
              file: await toFile(audio.bytes, `audio.${audio.mimeType.split("/")[1]?.split(";")[0] ?? "webm"}`, {
                type: audio.mimeType,
              }),
            })
          : await groq().audio.transcriptions.create({ ...common, url: audio.signedUrl });
        return { kind: "done", utterances: segmentsToUtterances(res) };
      } catch (err) {
        if (err instanceof ProviderError) throw err;
        const e = err as { status?: number; headers?: Headers | Record<string, string>; message?: string; name?: string };
        if (typeof e.status === "number") {
          const retry = e.headers instanceof Headers ? e.headers.get("retry-after") : e.headers?.["retry-after"];
          throw providerErrorFromStatus(e.status, retry, e.message);
        }
        throw new ProviderError("provider_error", undefined, `${e.name ?? "error"}: ${safeDetail(e.message)}`);
      }
    },
  };
}
