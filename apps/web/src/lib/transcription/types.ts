import type { AudioTrack } from "@aminute/shared";

/** Times are milliseconds from the start of the audio file. */
export type Utterance = {
  speaker: string;
  startMs: number;
  endMs: number;
  text: string;
  /** Whisper only: probability the segment is silence (used by clean-up, 7.5 step 3). */
  noSpeechProb?: number;
};

export type TranscribeOptions = {
  track: AudioTrack;
  language: "en";
  vocabulary: string[];
  webhookUrl?: string;
};

export type TranscribeResult =
  | { kind: "done"; utterances: Utterance[] } // Groq, Gemini
  | { kind: "pending"; jobId: string }; // AssemblyAI (webhook later)

export type AudioInput = { signedUrl: string; bytes?: Buffer; mimeType: string; durationMs?: number };

export interface TranscriptionProvider {
  name: "groq" | "gemini" | "assemblyai";
  transcribe(audio: AudioInput, opts: TranscribeOptions): Promise<TranscribeResult>;
  fetchResult?(jobId: string): Promise<{ status: "done" | "error" | "processing"; utterances?: Utterance[]; error?: string }>;
}
