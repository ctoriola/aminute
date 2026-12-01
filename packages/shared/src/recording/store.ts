
import type { AudioTrack, PipelineMode } from "../firestore";
import type { SegmentInfo } from "./session";
import { openDB, type DBSchema, type IDBPDatabase } from "idb";

/** A recording kept in this browser until its upload finishes (survives a crash or a closed tab). */
export type LocalRecording = {
  localId: string;
  title: string | null;
  mode: "online" | "in_person";
  /** Online recordings from the extension: meeting platform and host name (never the full URL). */
  platform?: "google_meet" | "zoom" | "teams" | "webex" | "other" | null;
  sourceHost?: string | null;
  pipelineMode: PipelineMode;
  startedAt: number;
  endedAt: number | null;
  segments: SegmentInfo[];
  mimeTypes: Partial<Record<AudioTrack, string>>;
  /** recording -> stopped (ready to upload) -> created (meeting exists) -> uploaded (files registered). */
  stage: "recording" | "stopped" | "created" | "uploaded";
  /** Upload retries so far (extension backoff). */
  uploadAttempts?: number;
  meetingId: string | null;
};

export type StoredChunk = { id?: number; localId: string; track: AudioTrack; segment: number; seq: number; blob: Blob };

interface Schema extends DBSchema {
  recordings: { key: string; value: LocalRecording };
  chunks: { key: number; value: StoredChunk; indexes: { byRecording: string } };
}

let dbPromise: Promise<IDBPDatabase<Schema>> | null = null;
function db() {
  dbPromise ??= openDB<Schema>("aminute-recordings", 1, {
    upgrade(d) {
      d.createObjectStore("recordings", { keyPath: "localId" });
      d.createObjectStore("chunks", { keyPath: "id", autoIncrement: true }).createIndex("byRecording", "localId");
    },
  });
  return dbPromise;
}

export async function saveRecording(r: LocalRecording) {
  await (await db()).put("recordings", r);
}

export async function getRecording(localId: string) {
  return (await db()).get("recordings", localId);
}

export async function addChunk(c: StoredChunk) {
  await (await db()).add("chunks", c);
}

export async function listRecordings(): Promise<LocalRecording[]> {
  return (await (await db()).getAll("recordings")).sort((a, b) => b.startedAt - a.startedAt);
}

export async function chunksFor(localId: string): Promise<StoredChunk[]> {
  return (await db()).getAllFromIndex("chunks", "byRecording", localId);
}

export async function deleteRecording(localId: string) {
  const d = await db();
  const tx = d.transaction(["recordings", "chunks"], "readwrite");
  const keys = await tx.objectStore("chunks").index("byRecording").getAllKeys(localId);
  await Promise.all([...keys.map((k) => tx.objectStore("chunks").delete(k)), tx.objectStore("recordings").delete(localId)]);
  await tx.done;
}
