import type { MergedUtterance } from "@aminute/shared";

export function msToClock(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return [h, m, s].map((n) => String(n).padStart(2, "0")).join(":");
}

/** One line per utterance: "[hh:mm:ss] Label: text", labels replaced from the speaker map. Never truncated. */
export function formatTranscript(utterances: MergedUtterance[], speakerMap: Record<string, string> = {}): string {
  return utterances
    .map((u) => `[${msToClock(u.startMs)}] ${speakerMap[u.speaker]?.trim() || u.speaker}: ${u.text}`)
    .join("\n");
}
