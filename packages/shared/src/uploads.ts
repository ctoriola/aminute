/** Upload rules shared by the dashboard, the extension and the API. */
export const MAX_UPLOAD_BYTES = 50 * 1024 * 1024;

/** Canonical content type per file extension (browsers disagree, e.g. Safari sends audio/x-m4a). */
export const AUDIO_TYPES = {
  webm: "audio/webm",
  ogg: "audio/ogg",
  mp3: "audio/mpeg",
  m4a: "audio/mp4",
  wav: "audio/wav",
} as const;

export type AudioExt = keyof typeof AUDIO_TYPES;

const ALIASES: Record<string, AudioExt> = {
  "audio/webm": "webm",
  "video/webm": "webm",
  "audio/ogg": "ogg",
  "audio/mpeg": "mp3",
  "audio/mp3": "mp3",
  "audio/mp4": "m4a",
  "audio/x-m4a": "m4a",
  "audio/m4a": "m4a",
  "audio/aac": "m4a",
  "audio/wav": "wav",
  "audio/x-wav": "wav",
  "audio/wave": "wav",
};

/** Extension for a file, from its name first, then its type. Null if not an accepted audio file. */
export function audioExt(fileName: string, mimeType: string): AudioExt | null {
  const fromName = fileName.toLowerCase().split(".").pop();
  if (fromName && fromName in AUDIO_TYPES) return fromName as AudioExt;
  return ALIASES[mimeType.split(";")[0]!.trim().toLowerCase()] ?? null;
}

export function extFromContentType(contentType: string): AudioExt | null {
  return ALIASES[contentType.split(";")[0]!.trim().toLowerCase()] ?? null;
}
