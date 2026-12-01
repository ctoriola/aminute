import "server-only";

import type { GoogleGenAI } from "@google/genai";
import { MinutesOutputSchema } from "@aminute/shared";
import { ProviderError } from "@/lib/pipeline/errors";
import { geminiClient, geminiError, geminiModel, parseJson, toGeminiSchema } from "./gemini-client";
import type { SummaryProvider } from "./types";

/** Free-mode summary: same prompts as Claude, JSON output validated with zod, one retry on invalid JSON. */
export function createGeminiSummariser(client?: GoogleGenAI): SummaryProvider {
  return {
    name: "gemini",
    async summarise({ system, user }) {
      const ai = client ?? geminiClient();
      const model = geminiModel();
      for (let attempt = 0; attempt < 2; attempt++) {
        let res;
        try {
          res = await ai.models.generateContent({
            model,
            contents: [{ role: "user", parts: [{ text: user }] }],
            config: {
              systemInstruction: system,
              responseMimeType: "application/json",
              responseJsonSchema: toGeminiSchema(MinutesOutputSchema),
            },
          });
        } catch (err) {
          throw geminiError(err);
        }
        if (res.promptFeedback?.blockReason) throw new ProviderError("refused");
        const output = parseJson(res.text, MinutesOutputSchema);
        if (output) {
          return {
            output,
            model,
            inputTokens: res.usageMetadata?.promptTokenCount,
            outputTokens: res.usageMetadata?.candidatesTokenCount,
          };
        }
      }
      throw new ProviderError("invalid_output");
    },
  };
}
