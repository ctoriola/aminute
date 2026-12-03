import type { AudioTrack, PipelineMode } from "@aminute/shared";

export type ProviderName = "groq" | "gemini" | "assemblyai";

export type Route = {
  provider: ProviderName;
  /** Used if the primary fails or is rate-limited (Free mode). */
  fallback?: { provider: ProviderName; maxBytes: number };
  /** AssemblyAI speaker diarisation (Pro). */
  speakerLabels?: boolean;
};

const GROQ_FALLBACK_MAX_BYTES = 25 * 1024 * 1024;

/**
 * Spec 7.1 provider routing, changed for Groq's Free tier limits from 14 December 2026 (Whisper: 30 minutes of
 * audio per hour and 2 hours per day). Gemini now transcribes every Free track first and Groq Whisper is the backup;
 * FREE_PRIMARY_TRANSCRIBER=groq restores the original table (mic and tab on Groq, with Gemini as their backup).
 */
export function routeTranscription(
  mode: PipelineMode,
  track: AudioTrack,
  env: Record<string, string | undefined> = process.env,
): Route {
  if (mode === "pro") {
    return { provider: "assemblyai", speakerLabels: track !== "mic" };
  }
  const geminiFirst: Route = { provider: "gemini", fallback: { provider: "groq", maxBytes: GROQ_FALLBACK_MAX_BYTES } };
  if (env.FREE_PRIMARY_TRANSCRIBER !== "groq" || track === "single") return geminiFirst;
  return { provider: "groq", fallback: { provider: "gemini", maxBytes: Number.POSITIVE_INFINITY } };
}

export function summaryProviderFor(mode: PipelineMode): "gemini" | "claude" {
  return mode === "pro" ? "claude" : "gemini";
}

/** Free mode: Groq's text model writes the minutes when Gemini fails or is busy. Pro has no fallback (privacy). */
export function summaryFallbackFor(mode: PipelineMode): "groq" | null {
  return mode === "pro" ? null : "groq";
}
