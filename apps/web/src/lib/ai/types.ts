import type { MinutesOutput } from "@aminute/shared";

export interface SummaryProvider {
  name: "gemini" | "claude" | "groq";
  summarise(input: { system: string; user: string }): Promise<{
    output: MinutesOutput;
    model: string;
    inputTokens?: number;
    outputTokens?: number;
  }>;
}
