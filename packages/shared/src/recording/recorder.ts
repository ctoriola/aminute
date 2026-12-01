import type { AudioTrack } from "../firestore";
import { CHUNK_MS, TRACK_BITRATE, pickMimeType } from "./mime";

export type Chunk = { track: AudioTrack; segment: number; seq: number; blob: Blob };

/**
 * One MediaRecorder for one track and one segment. A new TrackRecorder per segment means every file
 * starts with its own header and plays on its own (spec P6.6, gotcha "only the first chunk has the header").
 */
export class TrackRecorder {
  readonly mimeType: string;
  private recorder: MediaRecorder;
  private seq = 0;
  private stopped: Promise<void>;

  constructor(
    stream: MediaStream,
    readonly track: AudioTrack,
    readonly segment: number,
    onChunk: (c: Chunk) => void,
  ) {
    const mime = pickMimeType(track, (t) => MediaRecorder.isTypeSupported(t));
    if (!mime) throw new Error("recording_not_supported");
    this.mimeType = mime;
    this.recorder = new MediaRecorder(stream, { mimeType: mime, audioBitsPerSecond: TRACK_BITRATE[track] });
    this.recorder.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) onChunk({ track, segment, seq: this.seq++, blob: e.data });
    };
    this.stopped = new Promise((resolve) => {
      this.recorder.onstop = () => resolve();
    });
  }

  start() {
    this.recorder.start(CHUNK_MS);
  }

  pause() {
    if (this.recorder.state === "recording") this.recorder.pause();
  }

  resume() {
    if (this.recorder.state === "paused") this.recorder.resume();
  }

  /** Stops and waits for the final chunk. */
  async stop(): Promise<void> {
    if (this.recorder.state !== "inactive") this.recorder.stop();
    await this.stopped;
  }
}
