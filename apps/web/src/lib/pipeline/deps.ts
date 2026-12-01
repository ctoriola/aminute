import "server-only";

import { createGeminiSummariser } from "@/lib/ai/gemini";
import { createGroqSummariser } from "@/lib/ai/groq";
import { adminDb } from "@/lib/firebase/admin";
import { appUrl } from "@/lib/http/secrets";
import { signedGetUrl } from "@/lib/storage/b2";
import { createGeminiTranscriber } from "@/lib/transcription/gemini";
import { createGroqProvider } from "@/lib/transcription/groq";
import { advance, type AdvanceDeps, type AdvanceOutcome } from "./advance";
import { onMeetingReady } from "./notify";

export const ADVANCE_BUDGET_MS = 240_000;

/** Real providers and services. Pro providers (AssemblyAI, Claude) join in P3.18. */
export function pipelineDeps(): AdvanceDeps {
  return {
    db: adminDb(),
    now: () => new Date(),
    budgetMs: ADVANCE_BUDGET_MS,
    transcribers: { groq: createGroqProvider(), gemini: createGeminiTranscriber() },
    summarisers: { gemini: createGeminiSummariser(), groq: createGroqSummariser() },
    signedGetUrl: (key) => signedGetUrl(key),
    continueLater: async (meetingId) => {
      const secret = process.env.INTERNAL_SECRET;
      if (!secret) throw new Error("internal_secret_missing");
      const res = await fetch(`${appUrl()}/api/internal/advance/${meetingId}`, {
        method: "POST",
        headers: { "x-internal-secret": secret },
      });
      if (!res.ok) throw new Error(`continue_http_${res.status}`);
    },
    onReady: (meetingId) => onMeetingReady(meetingId),
    webhookUrl: `${appUrl()}/api/webhooks/assemblyai`,
  };
}

export function runAdvance(meetingId: string): Promise<AdvanceOutcome> {
  return advance(meetingId, pipelineDeps());
}
