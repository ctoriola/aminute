import type { PipelineMode } from "@aminute/shared";

/** Typed messages between the popup, the service worker and the offscreen document (P6.1). */
export type RecordingStatus = "idle" | "starting" | "recording" | "paused" | "uploading" | "processing" | "error";

export type RecorderState = {
  status: RecordingStatus;
  mode: "online" | "in_person";
  title: string | null;
  localId: string | null;
  /** Recorded time before the current running stretch, and when that stretch began (null while paused). */
  recordedBeforeMs: number;
  runningSince: number | null;
  progress: number;
  meetingId: string | null;
  error: string | null;
  pendingUploads: number;
};

export const IDLE_STATE: RecorderState = {
  status: "idle",
  mode: "online",
  title: null,
  localId: null,
  recordedBeforeMs: 0,
  runningSince: null,
  progress: 0,
  meetingId: null,
  error: null,
  pendingUploads: 0,
};

export type StartRequest = {
  mode: "online" | "in_person";
  title: string | null;
  pipelineMode: PipelineMode;
  /** Online: stream ID from chrome.tabCapture.getMediaStreamId (needs the popup's user gesture). */
  streamId?: string;
  tabUrl?: string;
};

export type Message =
  | { type: "START"; request: StartRequest }
  | { type: "PAUSE" }
  | { type: "RESUME" }
  | { type: "STOP" }
  | { type: "GET_STATE" }
  | { type: "UPLOAD_PENDING" }
  | { type: "DOWNLOAD_PENDING"; localId: string }
  // offscreen -> service worker
  | { type: "STATE"; patch: Partial<RecorderState> }
  // offscreen -> popup (direct, frequent)
  | { type: "LEVELS"; mic: number; tab: number }
  | { type: "UPLOAD_PROGRESS"; pct: number }
  | { type: "ERROR"; message: string }
  // service worker -> offscreen
  | { type: "OFFSCREEN_START"; request: StartRequest }
  | { type: "OFFSCREEN_PAUSE" }
  | { type: "OFFSCREEN_RESUME" }
  | { type: "OFFSCREEN_STOP" }
  | { type: "OFFSCREEN_UPLOAD_PENDING" };

export const send = <T = unknown>(m: Message) => chrome.runtime.sendMessage(m) as Promise<T>;

export function recordedMs(s: RecorderState, now = Date.now()): number {
  return s.recordedBeforeMs + (s.runningSince ? now - s.runningSince : 0);
}
