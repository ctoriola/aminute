import type { MinutesOutput } from "@aminute/shared";

export interface SummaryProvider {
  name: "gemini" | "claude" | "groq";
  /** Largest prompt (estimated tokens) this provider can take; unset means no practical limit. */
  maxInputTokens?: number;
  summarise(input: { system: string; user: string }): Promise<{
    output: MinutesOutput;
    model: string;
    inputTokens?: number;
    outputTokens?: number;
  }>;
}

/** Rough token estimate for English text (about 4 characters per token). */
export function estimateTokens(text: string): number {
  return Math.ceil(text.length / 4);
}
