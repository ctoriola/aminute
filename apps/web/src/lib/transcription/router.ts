import type { AudioTrack, PipelineMode } from "@aminute/shared";

export type ProviderName = "groq" | "gemini" | "assemblyai";

export type Route = {
  provider: ProviderName;
  /** Used if the primary fails or is rate-limited (Free single track only). */
  fallback?: { provider: ProviderName; maxBytes: number };
  /** AssemblyAI speaker diarisation (Pro). */
  speakerLabels?: boolean;
};

const GROQ_FALLBACK_MAX_BYTES = 25 * 1024 * 1024;

/** Spec 7.1 provider routing. */
export function routeTranscription(
  mode: PipelineMode,
  track: AudioTrack,
  env: Record<string, string | undefined> = process.env,
): Route {
  if (mode === "pro") {
    return { provider: "assemblyai", speakerLabels: track !== "mic" };
  }
  switch (track) {
    case "mic":
      return { provider: "groq" };
    case "tab":
      return env.FREE_TAB_SPEAKERS === "true" ? { provider: "gemini" } : { provider: "groq" };
    case "single":
      return { provider: "gemini", fallback: { provider: "groq", maxBytes: GROQ_FALLBACK_MAX_BYTES } };
  }
}

export function summaryProviderFor(mode: PipelineMode): "gemini" | "claude" {
  return mode === "pro" ? "claude" : "gemini";
}

/** Free mode: Groq's text model writes the minutes when Gemini fails or is busy. Pro has no fallback (privacy). */
export function summaryFallbackFor(mode: PipelineMode): "groq" | null {
  return mode === "pro" ? null : "groq";
}
