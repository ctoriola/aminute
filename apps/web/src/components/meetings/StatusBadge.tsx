import type { MeetingStatus, PipelineMode } from "@aminute/shared";
import { Badge } from "@/components/ui/badge";

const LABEL: Record<MeetingStatus, string> = {
  recording: "Recording",
  uploading: "Uploading",
  uploaded: "Uploaded",
  transcribing: "Transcribing",
  summarizing: "Writing minutes",
  ready: "Ready",
  failed: "Failed",
};

export function StatusBadge({ status }: { status: MeetingStatus }) {
  const variant = status === "ready" ? "default" : status === "failed" ? "destructive" : "secondary";
  return <Badge variant={variant}>{LABEL[status]}</Badge>;
}

export function ModeBadge({ mode }: { mode: PipelineMode }) {
  return <Badge variant="outline">{mode === "pro" ? "Pro" : "Free"}</Badge>;
}

export const IN_PROGRESS_STATUSES: MeetingStatus[] = ["uploaded", "transcribing", "summarizing"];

/** Plain-English messages for "<step>:<code>" meeting errors (P8.4 extends this). */
export function meetingErrorMessage(error: string | null): string {
  const code = error?.split(":")[1] ?? "";
  const messages: Record<string, string> = {
    no_speech: "No speech was found in this recording.",
    no_audio: "The recording is missing.",
    rate_limited: "The free service limit was reached. It will retry automatically.",
    provider_busy: "The AI service was too busy to write the minutes. Retry in a few minutes.",
    too_large: "This recording is too large to process.",
    invalid_output: "The AI returned an unreadable answer. Retry usually fixes this.",
    refused: "The AI declined to process this recording.",
    provider_unavailable: "This processing mode is not set up on the server.",
    provider_error: "A transcription or AI service failed. Retry usually fixes this.",
  };
  return messages[code] ?? "Something went wrong while processing this meeting.";
}
