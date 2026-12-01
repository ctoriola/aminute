"use client";

import { uploadRecording as upload } from "@aminute/shared/browser";
import { api } from "@/lib/api/client";

/** Dashboard upload: the shared uploader with the dashboard's API client. */
export function uploadRecording(localId: string, onProgress: (pct: number) => void): Promise<string> {
  return upload(localId, onProgress, api);
}
