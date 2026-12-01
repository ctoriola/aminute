import type { AudioTrack, MergedUtterance } from "@aminute/shared";
import { cleanWhisper, normaliseText } from "@/lib/transcription/cleanup";
import type { Utterance } from "@/lib/transcription/types";

export type TranscribedFile = {
  track: AudioTrack;
  segment: number;
  offsetMs: number;
  provider: "groq" | "gemini" | "assemblyai";
  utterances: Utterance[];
};

const ECHO_WINDOW_MS = 3000;
const ECHO_MIN_WORDS = 4;
const ECHO_MIN_JACCARD = 0.6;

/**
 * Spec 7.5 step 2. Provider labels are "" (Groq) or "Speaker A/B..." (Gemini, AssemblyAI).
 * Letters are per segment; v1 keeps them and lets the user fix mismatches with the rename panel.
 */
export function trackLabel(track: AudioTrack, providerLabel: string): string {
  const letter = providerLabel.trim().match(/^speaker\s+([a-z0-9]+)$/i)?.[1]?.toUpperCase();
  if (track === "mic") return "Me";
  if (track === "tab") return letter ? `Remote ${letter}` : "Remote";
  return letter ? `Speaker ${letter}` : "Speaker";
}

function words(text: string): string[] {
  return normaliseText(text).split(" ").filter(Boolean);
}

export function jaccard(a: string, b: string): number {
  const A = new Set(words(a));
  const B = new Set(words(b));
  if (!A.size && !B.size) return 0;
  let inter = 0;
  for (const w of A) if (B.has(w)) inter++;
  return inter / (A.size + B.size - inter);
}

/** Step 4: drop "Me" lines that are the meeting audio leaking into the microphone. */
export function removeEcho(utterances: MergedUtterance[]): MergedUtterance[] {
  const remote = utterances.filter((u) => u.track === "tab");
  return utterances.filter((u) => {
    if (u.track !== "mic" || words(u.text).length < ECHO_MIN_WORDS) return true;
    return !remote.some((r) => Math.abs(r.startMs - u.startMs) <= ECHO_WINDOW_MS && jaccard(r.text, u.text) >= ECHO_MIN_JACCARD);
  });
}

/** Spec 7.5: offsets, labels, Whisper clean-up, echo filter, sort and merge consecutive lines per speaker. */
export function mergeTracks(files: TranscribedFile[]): MergedUtterance[] {
  const all: MergedUtterance[] = files.flatMap((f) => {
    const cleaned = f.provider === "groq" ? cleanWhisper(f.utterances) : f.utterances;
    return cleaned.map((u) => ({
      speaker: trackLabel(f.track, u.speaker),
      track: f.track,
      startMs: u.startMs + f.offsetMs,
      endMs: u.endMs + f.offsetMs,
      text: u.text.trim(),
    }));
  });

  const sorted = removeEcho(all).sort((a, b) => a.startMs - b.startMs || a.endMs - b.endMs);

  const merged: MergedUtterance[] = [];
  for (const u of sorted) {
    const last = merged[merged.length - 1];
    if (last && last.speaker === u.speaker && last.track === u.track) {
      last.text = `${last.text} ${u.text}`;
      last.endMs = Math.max(last.endMs, u.endMs);
    } else {
      merged.push({ ...u });
    }
  }
  return merged;
}
