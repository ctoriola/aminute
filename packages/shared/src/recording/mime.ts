import type { AudioTrack } from "../firestore";

/** Bitrates from the spec (P6.6). */
export const TRACK_BITRATE: Record<AudioTrack, number> = { tab: 32_000, mic: 24_000, single: 32_000 };
export const CHUNK_MS = 5000;
export const SEGMENT_MS = 30 * 60 * 1000;
export const MAX_RECORDING_MS = 3 * 60 * 60 * 1000;

/**
 * Picks a MediaRecorder type. Single tracks go to Gemini, whose documented audio types include AAC (MP4) but not WebM,
 * so they prefer MP4 where the browser can record it. Mic and tab tracks go to Groq, which takes WebM/Opus.
 */
export function pickMimeType(track: AudioTrack, isSupported: (t: string) => boolean): string | null {
  const mp4 = ["audio/mp4;codecs=mp4a.40.2", "audio/mp4"];
  const webm = ["audio/webm;codecs=opus", "audio/webm"];
  const order = track === "single" ? [...mp4, ...webm] : [...webm, ...mp4];
  return order.find((t) => isSupported(t)) ?? null;
}

/** "audio/webm;codecs=opus" -> "audio/webm" (what storage and the API expect). */
export function baseMimeType(mime: string): string {
  return mime.split(";")[0]!.trim();
}
