import type { AudioTrack } from "../firestore";
import { SEGMENT_MS, baseMimeType } from "./mime";
import { chunksFor, deleteRecording, getRecording, saveRecording, type LocalRecording } from "./store";

/** Calls the A Minute API (JSON in and out); throws an error with a `code` on failure. */
export type ApiCall = <T = unknown>(path: string, init?: { method?: string; body?: unknown }) => Promise<T>;

type FileToSend = { track: AudioTrack; segment: number; blob: Blob; contentType: string; offsetMs: number; durationMs: number };

/** Joins each track's chunks per segment, in order, into one playable file (P7.2). */
export async function buildFiles(rec: LocalRecording): Promise<FileToSend[]> {
  const chunks = await chunksFor(rec.localId);
  const groups = new Map<string, typeof chunks>();
  for (const c of chunks) {
    const key = `${c.track}:${c.segment}`;
    groups.set(key, [...(groups.get(key) ?? []), c]);
  }
  const files: FileToSend[] = [];
  for (const [key, list] of groups) {
    const [track, seg] = key.split(":") as [AudioTrack, string];
    const segment = Number(seg);
    const info = rec.segments.find((s) => s.segment === segment);
    const contentType = baseMimeType(rec.mimeTypes[track] ?? "audio/webm");
    list.sort((a, b) => a.seq - b.seq);
    files.push({
      track,
      segment,
      blob: new Blob(list.map((c) => c.blob), { type: contentType }),
      contentType,
      // An interrupted recording has no saved timing: segments are 30 minutes of recorded time each.
      offsetMs: info?.offsetMs ?? segment * SEGMENT_MS,
      durationMs: info?.durationMs ?? 0,
    });
  }
  return files.sort((a, b) => a.segment - b.segment || a.track.localeCompare(b.track));
}

function put(url: string, blob: Blob, contentType: string, onProgress: (loaded: number) => void): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", url);
    xhr.setRequestHeader("Content-Type", contentType);
    xhr.upload.onprogress = (e) => onProgress(e.loaded);
    xhr.onload = () => (xhr.status >= 200 && xhr.status < 300 ? resolve() : reject(new Error(`upload_http_${xhr.status}`)));
    xhr.onerror = () => reject(new Error("upload_blocked"));
    xhr.send(blob);
  });
}

/**
 * Creates the meeting, uploads every file straight to storage, registers them and starts processing.
 * Safe to call again after a failure: it resumes from the last finished stage. Returns the meeting ID.
 */
export async function uploadRecording(localId: string, onProgress: (pct: number) => void, api: ApiCall): Promise<string> {
  let rec = await getRecording(localId);
  if (!rec) throw new Error("recording_missing");
  const durationMs = rec.segments.reduce((sum, s) => sum + s.durationMs, 0);
  const durationSeconds = Math.round(durationMs / 1000);

  if (rec.stage === "stopped" || rec.stage === "recording" || !rec.meetingId) {
    const { id } = await api<{ id: string }>("/api/meetings", {
      body: {
        mode: rec.mode,
        pipelineMode: rec.pipelineMode,
        title: rec.title,
        platform: rec.platform ?? null,
        sourceHost: rec.sourceHost ?? null,
        startedAt: new Date(rec.startedAt).toISOString(),
        endedAt: rec.endedAt ? new Date(rec.endedAt).toISOString() : null,
        durationSeconds,
      },
    });
    rec = { ...rec, meetingId: id, stage: "created" };
    await saveRecording(rec);
  }
  const meetingId = rec.meetingId!;

  if (rec.stage === "created") {
    const files = await buildFiles(rec);
    if (!files.length) throw new Error("no_audio_recorded");
    const total = files.reduce((s, f) => s + f.blob.size, 0) || 1;
    const { files: urls } = await api<{ files: { track: AudioTrack; segment: number; url: string; contentType: string }[] }>(
      `/api/meetings/${meetingId}/upload-urls`,
      { body: { files: files.map((f) => ({ track: f.track, segment: f.segment, contentType: f.contentType })) } },
    );
    let done = 0;
    for (const f of files) {
      const target = urls.find((u) => u.track === f.track && u.segment === f.segment)!;
      await put(target.url, f.blob, target.contentType, (loaded) => onProgress(Math.round(((done + loaded) / total) * 100)));
      done += f.blob.size;
      await api(`/api/meetings/${meetingId}/audio-files`, {
        body: { track: f.track, segment: f.segment, offsetMs: f.offsetMs, durationMs: f.durationMs, contentType: f.contentType },
      });
    }
    await api(`/api/meetings/${meetingId}/uploaded`, {
      body: { endedAt: rec.endedAt ? new Date(rec.endedAt).toISOString() : null, durationSeconds },
    });
    rec = { ...rec, stage: "uploaded" };
    await saveRecording(rec);
  }

  try {
    await api(`/api/meetings/${meetingId}/process`, { body: {} });
  } catch (err) {
    // Already processing (a previous attempt got this far) is fine.
    if ((err as { code?: string }).code !== "not_uploaded") throw err;
  }
  await deleteRecording(localId);
  onProgress(100);
  return meetingId;
}
