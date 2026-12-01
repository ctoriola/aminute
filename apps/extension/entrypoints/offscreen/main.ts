import { RecordingSession, platformFromUrl, type AudioTrack } from "@aminute/shared";
import { addChunk, listRecordings, saveRecording, uploadRecording, type LocalRecording } from "@aminute/shared/browser";
import { api } from "@/lib/api";
import type { Message, RecorderState, StartRequest } from "@/lib/messages";

/** The recording engine (P6.3 to P6.14) and uploader (P7.1 to P7.5). Lives while recording or uploading. */

let session: RecordingSession | null = null;
let local: LocalRecording | null = null;
let teardown: () => void = () => {};
let uploading = false;

const post = (m: Message) => chrome.runtime.sendMessage(m).catch(() => {});
const state = (patch: Partial<RecorderState>) => post({ type: "STATE", patch });

function levelMeter(stream: MediaStream, ctx: AudioContext): () => number {
  const analyser = ctx.createAnalyser();
  analyser.fftSize = 512;
  ctx.createMediaStreamSource(stream).connect(analyser);
  const data = new Uint8Array(analyser.fftSize);
  return () => {
    analyser.getByteTimeDomainData(data);
    let sum = 0;
    for (const v of data) sum += ((v - 128) / 128) ** 2;
    return Math.min(1, Math.sqrt(sum / data.length) * 4);
  };
}

async function countPending(): Promise<number> {
  return (await listRecordings()).filter((r) => r.localId !== local?.localId).length;
}

async function start(req: StartRequest) {
  let mic: MediaStream | null = null;
  let tab: MediaStream | null = null;
  try {
    // P6.5: microphone (permission was granted once on the permission page, P5.6).
    mic = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
    if (req.mode === "online") {
      if (!req.streamId) throw new Error("no_stream");
      // P6.3: the tab stream from chrome.tabCapture.getMediaStreamId.
      tab = await navigator.mediaDevices.getUserMedia({
        audio: { mandatory: { chromeMediaSource: "tab", chromeMediaSourceId: req.streamId } } as MediaTrackConstraints,
        video: false,
      });
    }
  } catch (err) {
    mic?.getTracks().forEach((t) => t.stop());
    tab?.getTracks().forEach((t) => t.stop());
    const name = (err as Error).name;
    await state({ status: "error", error: name === "NotAllowedError" ? "mic_permission" : "capture_failed" });
    return;
  }

  const ctx = new AudioContext();
  // P6.4: capturing a tab mutes it for the user, so play it back.
  if (tab) ctx.createMediaStreamSource(tab).connect(ctx.destination);
  const micLevel = levelMeter(mic, ctx);
  const tabLevel = tab ? levelMeter(tab, ctx) : () => 0;

  const where = req.mode === "online" ? platformFromUrl(req.tabUrl) : null;
  local = {
    localId: crypto.randomUUID(),
    title: req.title,
    mode: req.mode,
    pipelineMode: req.pipelineMode,
    platform: where?.platform ?? null,
    sourceHost: where?.sourceHost ?? null,
    startedAt: Date.now(),
    endedAt: null,
    segments: [],
    mimeTypes: {},
    stage: "recording",
    meetingId: null,
  };
  await saveRecording(local);
  const localId = local.localId;

  const streams: Partial<Record<AudioTrack, MediaStream>> = tab ? { tab, mic } : { single: mic };
  session = new RecordingSession(streams, {
    onChunk: (c) => {
      if (local && !local.mimeTypes[c.track]) {
        local = { ...local, mimeTypes: { ...local.mimeTypes, [c.track]: c.mimeType } };
        void saveRecording(local);
      }
      void addChunk({ localId, track: c.track, segment: c.segment, seq: c.seq, blob: c.blob });
    },
    onSegment: (info) => {
      if (local) {
        local = { ...local, segments: [...local.segments.filter((s) => s.segment !== info.segment), info] };
        void saveRecording(local);
      }
    },
    // P6.13: the meeting tab closed (track ended) or the 3-hour cap.
    onAutoStop: () => void finish(true),
  });

  // P6.12: levels for the popup every 500 ms.
  const levels = setInterval(() => void post({ type: "LEVELS", mic: micLevel(), tab: tabLevel() }), 500);
  teardown = () => {
    clearInterval(levels);
    mic?.getTracks().forEach((t) => t.stop());
    tab?.getTracks().forEach((t) => t.stop());
    void ctx.close();
  };
  session.start();
  await state({ status: "recording", localId, mode: req.mode, title: req.title, recordedBeforeMs: 0, runningSince: Date.now(), error: null, meetingId: null });
}

/** P6.14 then P7.1 to P7.4: stop everything, then upload. */
async function finish(alreadyStopped = false) {
  const s = session;
  const rec = local;
  if (!s || !rec) return;
  if (!alreadyStopped) await s.stop();
  teardown();
  session = null;
  local = { ...rec, segments: s.segments, endedAt: Date.now(), stage: "stopped" };
  await saveRecording(local);
  const localId = local.localId;
  local = null;
  await upload([localId]);
}

async function upload(ids: string[]) {
  if (uploading) return;
  uploading = true;
  try {
    for (const localId of ids) {
      await state({ status: "uploading", progress: 0, localId, error: null });
      try {
        const meetingId = await uploadRecording(localId, (pct) => void post({ type: "UPLOAD_PROGRESS", pct }), api);
        await state({ status: "processing", meetingId, localId: null, progress: 100, pendingUploads: await countPending() });
      } catch (err) {
        // P7.5: keep it for the retry queue (alarm every 5 minutes, back online, browser start).
        const code = (err as { code?: string; message?: string }).code ?? (err as Error).message;
        await state({ status: "idle", localId: null, error: `upload_failed:${code}`, pendingUploads: await countPending() });
      }
    }
  } finally {
    uploading = false;
  }
}

chrome.runtime.onMessage.addListener((msg: Message) => {
  switch (msg.type) {
    case "OFFSCREEN_START":
      void start(msg.request);
      break;
    case "OFFSCREEN_PAUSE":
      if (session) {
        session.pause();
        void state({ status: "paused", recordedBeforeMs: session.recordedMs(), runningSince: null });
      }
      break;
    case "OFFSCREEN_RESUME":
      if (session) {
        const before = session.recordedMs();
        session.resume();
        void state({ status: "recording", recordedBeforeMs: before, runningSince: Date.now() });
      }
      break;
    case "OFFSCREEN_STOP":
      void finish();
      break;
    case "OFFSCREEN_UPLOAD_PENDING":
      void (async () => {
        const waiting = (await listRecordings()).filter((r) => r.localId !== local?.localId).map((r) => r.localId);
        if (waiting.length) await upload(waiting);
        else await state({ pendingUploads: 0 });
      })();
      break;
  }
  return false;
});
