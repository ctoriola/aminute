import type { Utterance } from "./types";

/** Lines Whisper is known to invent on silence (spec 7.5 step 3). Compared lower-case without punctuation. */
export const WHISPER_HALLUCINATIONS = [
  "thank you",
  "thank you very much",
  "thank you so much",
  "thanks",
  "thanks for watching",
  "thank you for watching",
  "please subscribe",
  "bye",
  "bye bye",
  "you",
  "okay",
] as const;

export const NO_SPEECH_THRESHOLD = 0.6;
const NEIGHBOUR_WINDOW_MS = 5000;
const MAX_HALLUCINATION_WORDS = 4;

export function normaliseText(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s']/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function wordCount(text: string): number {
  return normaliseText(text).split(" ").filter(Boolean).length;
}

/** Groq only: drops silent segments and isolated short known hallucinations. */
export function cleanWhisper(utterances: Utterance[]): Utterance[] {
  const kept = utterances.filter((u) => (u.noSpeechProb ?? 0) <= NO_SPEECH_THRESHOLD);
  return kept.filter((u, i) => {
    if (wordCount(u.text) >= MAX_HALLUCINATION_WORDS) return true;
    if (!(WHISPER_HALLUCINATIONS as readonly string[]).includes(normaliseText(u.text))) return true;
    const hasNeighbour = kept.some(
      (o, j) => j !== i && o.startMs - u.endMs <= NEIGHBOUR_WINDOW_MS && u.startMs - o.endMs <= NEIGHBOUR_WINDOW_MS,
    );
    return hasNeighbour;
  });
}
