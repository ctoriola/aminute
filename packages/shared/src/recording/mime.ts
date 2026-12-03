import type { AudioTrack } from "../firestore";

/** Bitrates from the spec (P6.6). */
export const TRACK_BITRATE: Record<AudioTrack, number> = { tab: 32_000, mic: 24_000, single: 32_000 };
export const CHUNK_MS = 5000;
export const SEGMENT_MS = 30 * 60 * 1000;
export const MAX_RECORDING_MS = 3 * 60 * 60 * 1000;

/**
 * Picks a MediaRecorder type. Every Free track now goes to Gemini first (Groq's Free tier limits from 14 Dec 2026),
 * and Gemini's documented audio types include AAC but not WebM, so AAC in MP4 comes first for all tracks. WebM/Opus
 * is next (Groq, the backup, and AssemblyAI take it); a plain "audio/mp4" without a named codec comes last, since
 * it may hold Opus. The track is kept in the signature so a track-specific choice can come back without changes.
 */
export function pickMimeType(_track: AudioTrack, isSupported: (t: string) => boolean): string | null {
  const order = ["audio/mp4;codecs=mp4a.40.2", "audio/webm;codecs=opus", "audio/webm", "audio/mp4"];
  return order.find((t) => isSupported(t)) ?? null;
}

/** "audio/webm;codecs=opus" -> "audio/webm" (what storage and the API expect). */
export function baseMimeType(mime: string): string {
  return mime.split(";")[0]!.trim();
}
