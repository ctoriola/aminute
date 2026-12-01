import type { PipelineMode } from "@aminute/shared";

/** Pro mode is available only when both Pro keys are set (spec 7.1). */
export function proAvailable(): boolean {
  return Boolean(process.env.ASSEMBLYAI_API_KEY && process.env.ANTHROPIC_API_KEY);
}

export function defaultMode(): PipelineMode {
  return process.env.DEFAULT_PIPELINE_MODE === "pro" && proAvailable() ? "pro" : "free";
}
