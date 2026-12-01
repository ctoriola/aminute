import "server-only";

import Groq from "groq-sdk";
import { MinutesOutputSchema } from "@aminute/shared";
import { toGeminiSchema, parseJson } from "@/lib/ai/gemini-client";
import { ProviderError, providerErrorFromStatus, safeDetail } from "@/lib/pipeline/errors";
import type { SummaryProvider } from "./types";

/** Free-mode backup for writing minutes when Gemini fails or is busy. Same GROQ_API_KEY as Whisper. */
export function groqSummaryModel(): string {
  return process.env.GROQ_SUMMARY_MODEL?.trim() || "openai/gpt-oss-120b";
}

/**
 * Groq's free tier limits tokens per minute; longer meetings skip Groq and stay with Gemini.
 * About 6,000 tokens is roughly a 30-minute meeting. Override with GROQ_SUMMARY_MAX_INPUT_TOKENS.
 */
export function groqSummaryMaxInputTokens(): number {
  const n = Number(process.env.GROQ_SUMMARY_MAX_INPUT_TOKENS);
  return Number.isFinite(n) && n > 0 ? n : 6000;
}

type GroqLike = Pick<Groq, "chat">;

export function createGroqSummariser(client?: GroqLike): SummaryProvider {
  const groq = () => client ?? new Groq({ apiKey: process.env.GROQ_API_KEY });
  return {
    name: "groq",
    maxInputTokens: groqSummaryMaxInputTokens(),
    async summarise({ system, user }) {
      const model = groqSummaryModel();
      for (let attempt = 0; attempt < 2; attempt++) {
        let res;
        try {
          res = await groq().chat.completions.create({
            model,
            messages: [
              { role: "system", content: system },
              { role: "user", content: user },
            ],
            response_format: {
              type: "json_schema",
              json_schema: { name: "meeting_minutes", schema: toGeminiSchema(MinutesOutputSchema), strict: false },
            },
            reasoning_format: "hidden",
            reasoning_effort: "medium",
            temperature: 0.2,
            max_completion_tokens: 8000,
          });
        } catch (err) {
          const e = err as { status?: number; headers?: Headers | Record<string, string>; message?: string; name?: string };
          if (typeof e.status === "number") {
            const retry = e.headers instanceof Headers ? e.headers.get("retry-after") : e.headers?.["retry-after"];
            throw providerErrorFromStatus(e.status, retry, e.message);
          }
          throw new ProviderError("provider_error", undefined, `${e.name ?? "error"}: ${safeDetail(e.message)}`);
        }
        const output = parseJson(res.choices[0]?.message?.content ?? undefined, MinutesOutputSchema);
        if (output) {
          return { output, model, inputTokens: res.usage?.prompt_tokens, outputTokens: res.usage?.completion_tokens };
        }
      }
      throw new ProviderError("invalid_output");
    },
  };
}
