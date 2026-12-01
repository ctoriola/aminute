import type { AudioTrack } from "../firestore";
import { MAX_RECORDING_MS, SEGMENT_MS } from "./mime";
import { TrackRecorder, type Chunk } from "./recorder";

export type SegmentInfo = { segment: number; offsetMs: number; durationMs: number };

export type SessionEvents = {
  onChunk: (c: Chunk & { mimeType: string }) => void;
  /** A segment finished (or the session stopped): its timing on the meeting timeline. */
  onSegment?: (s: SegmentInfo) => void;
  /** The session stopped itself (3-hour cap or a source ended). */
  onAutoStop?: (reason: "max_duration" | "source_ended") => void;
};

/**
 * Records one or two tracks together (online: "tab" and "mic"; in person: "single"), restarting all
 * recorders every 30 minutes of recorded time so each segment is a complete file. Paused time is excluded.
 */
export class RecordingSession {
  private recorders: TrackRecorder[] = [];
  private segment = 0;
  private segmentStartRecordedMs = 0;
  /** Recorded (unpaused) time before the current running stretch. */
  private recordedBeforeMs = 0;
  private runningSince: number | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;
  private rolling = false;
  private stopping = false;
  readonly segments: SegmentInfo[] = [];

  constructor(
    private streams: Partial<Record<AudioTrack, MediaStream>>,
    private events: SessionEvents,
    private segmentMs = SEGMENT_MS,
    private now: () => number = () => Date.now(),
  ) {
    for (const stream of Object.values(streams)) {
      stream?.getAudioTracks().forEach((t) => t.addEventListener("ended", () => this.autoStop("source_ended")));
    }
  }

  get state(): "idle" | "recording" | "paused" | "stopped" {
    if (this.stopping) return "stopped";
    if (!this.recorders.length) return "idle";
    return this.runningSince === null ? "paused" : "recording";
  }

  /** Recorded time so far, excluding pauses. */
  recordedMs(): number {
    return this.recordedBeforeMs + (this.runningSince === null ? 0 : this.now() - this.runningSince);
  }

  start() {
    this.startRecorders();
    this.runningSince = this.now();
    this.timer = setInterval(() => this.tick(), 1000);
  }

  pause() {
    if (this.runningSince === null) return;
    this.recordedBeforeMs += this.now() - this.runningSince;
    this.runningSince = null;
    this.recorders.forEach((r) => r.pause());
  }

  resume() {
    if (this.runningSince !== null || this.stopping) return;
    this.runningSince = this.now();
    this.recorders.forEach((r) => r.resume());
  }

  /** Stops all recorders, flushes the last chunks and reports the final segment. */
  async stop(): Promise<SegmentInfo[]> {
    if (this.stopping) return this.segments;
    this.pause();
    this.stopping = true;
    if (this.timer) clearInterval(this.timer);
    await Promise.all(this.recorders.map((r) => r.stop()));
    this.closeSegment();
    return this.segments;
  }

  private startRecorders() {
    this.recorders = (Object.entries(this.streams) as [AudioTrack, MediaStream][]).map(([track, stream]) => {
      const r = new TrackRecorder(stream, track, this.segment, (c) => this.events.onChunk({ ...c, mimeType: r.mimeType }));
      r.start();
      return r;
    });
  }

  private closeSegment() {
    const info = {
      segment: this.segment,
      offsetMs: this.segmentStartRecordedMs,
      durationMs: Math.max(0, this.recordedMs() - this.segmentStartRecordedMs),
    };
    this.segments.push(info);
    this.events.onSegment?.(info);
  }

  private async tick() {
    if (this.stopping || this.rolling || this.runningSince === null) return;
    const recorded = this.recordedMs();
    if (recorded >= MAX_RECORDING_MS) return this.autoStop("max_duration");
    if (recorded - this.segmentStartRecordedMs < this.segmentMs) return;
    // New segment on the same streams: stop all, then start fresh recorders together.
    this.rolling = true;
    const old = this.recorders;
    this.closeSegment();
    this.segment += 1;
    this.segmentStartRecordedMs = recorded;
    this.startRecorders();
    await Promise.all(old.map((r) => r.stop()));
    this.rolling = false;
  }

  private async autoStop(reason: "max_duration" | "source_ended") {
    if (this.stopping) return;
    await this.stop();
    this.events.onAutoStop?.(reason);
  }
}
