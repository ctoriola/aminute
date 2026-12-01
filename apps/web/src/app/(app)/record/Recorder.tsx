"use client";

import { RecordingSession, type AudioTrack } from "@aminute/shared";
import { MicIcon, MonitorIcon, PauseIcon, PlayIcon, SquareIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { toast } from "sonner";
import { useAuth } from "@/components/auth/AuthProvider";
import { FreeModeNotice } from "@/components/notices/FreeModeNotice";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { api, friendlyError } from "@/lib/api/client";
import { useProfile } from "@/lib/data/useProfile";
import { addChunk, deleteRecording, listRecordings, saveRecording, type LocalRecording } from "@/lib/recording/store";
import { uploadRecording } from "@/lib/recording/upload";
import { cn } from "@/lib/utils";

type Mode = "in_person" | "online";
type Phase = "setup" | "starting" | "recording" | "paused" | "uploading";

function clock(ms: number) {
  const s = Math.floor(ms / 1000);
  return [Math.floor(s / 3600), Math.floor((s % 3600) / 60), s % 60].map((n) => String(n).padStart(2, "0")).join(":");
}

/** Online capture needs tab audio from getDisplayMedia: Chrome or Edge on a computer. */
function canCaptureTabAudio(): boolean {
  if (typeof navigator === "undefined" || !navigator.mediaDevices?.getDisplayMedia) return false;
  const ua = navigator.userAgent;
  return /Chrome|Edg\//.test(ua) && !/Mobile|Android|iPhone|iPad/.test(ua);
}

const noSubscribe = () => () => {};

/** A new local recording, started now. */
function newLocalRecording(fields: Pick<LocalRecording, "title" | "mode" | "pipelineMode">): LocalRecording {
  return { ...fields, localId: crypto.randomUUID(), startedAt: Date.now(), endedAt: null, segments: [], mimeTypes: {}, stage: "recording", meetingId: null };
}

/** Live level (0-1) of an audio stream, sampled every 200 ms. */
function useLevel(stream: MediaStream | null): number {
  const [level, setLevel] = useState(0);
  useEffect(() => {
    if (!stream || !stream.getAudioTracks().length) return;
    const ctx = new AudioContext();
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 512;
    ctx.createMediaStreamSource(stream).connect(analyser);
    const data = new Uint8Array(analyser.fftSize);
    const t = setInterval(() => {
      analyser.getByteTimeDomainData(data);
      let sum = 0;
      for (const v of data) sum += ((v - 128) / 128) ** 2;
      setLevel(Math.min(1, Math.sqrt(sum / data.length) * 4));
    }, 200);
    return () => {
      clearInterval(t);
      void ctx.close();
    };
  }, [stream]);
  return level;
}

function LevelBar({ label, level }: { label: string; level: number }) {
  return (
    <div className="space-y-1">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
        <div className="h-full bg-primary transition-[width] duration-200" style={{ width: `${Math.round(level * 100)}%` }} />
      </div>
    </div>
  );
}

function ConsentNotice({ onAccept }: { onAccept: () => void }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Before you record</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3 text-sm leading-6">
        <p>
          Recording laws differ between countries and organisations. You are responsible for telling people that you are
          recording and for getting their consent where it is required. A Minute does not notify other participants.
        </p>
        <p>
          Your recordings are stored privately in your account and deleted automatically after the period you choose in
          Settings. You can delete any meeting at any time.
        </p>
        <FreeModeNotice />
        <Button onClick={onAccept}>I understand</Button>
      </CardContent>
    </Card>
  );
}

export function Recorder() {
  const { user } = useAuth();
  const router = useRouter();
  const { profile } = useProfile();
  const [config, setConfig] = useState<{ proAvailable: boolean; defaultMode: "free" | "pro" } | null>(null);
  const [mode, setMode] = useState<Mode>("in_person");
  const [title, setTitle] = useState("");
  const [usePro, setUsePro] = useState(false);
  const [phase, setPhase] = useState<Phase>("setup");
  const [elapsed, setElapsed] = useState(0);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [micStream, setMicStream] = useState<MediaStream | null>(null);
  const [tabStream, setTabStream] = useState<MediaStream | null>(null);
  const [pending, setPending] = useState<LocalRecording[]>([]);
  // Browser capability: false while prerendering, real value in the browser.
  const onlineSupported = useSyncExternalStore(noSubscribe, canCaptureTabAudio, () => false);
  const session = useRef<RecordingSession | null>(null);
  const local = useRef<LocalRecording | null>(null);
  const cleanup = useRef<() => void>(() => {});
  const micLevel = useLevel(micStream);
  const tabLevel = useLevel(tabStream);

  const refreshPending = useCallback(() => {
    listRecordings()
      .then((rs) => setPending(rs.filter((r) => r.stage !== "recording" || r.localId !== local.current?.localId)))
      .catch(() => {});
  }, []);

  useEffect(() => {
    refreshPending();
  }, [refreshPending]);

  useEffect(() => {
    if (!user) return;
    api<{ proAvailable: boolean; defaultMode: "free" | "pro" }>("/api/config").then(
      (c) => {
        setConfig(c);
        setUsePro(c.proAvailable && c.defaultMode === "pro");
      },
      () => {},
    );
  }, [user]);

  // Warn before closing the tab while recording.
  useEffect(() => {
    if (phase !== "recording" && phase !== "paused") return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [phase]);

  useEffect(() => () => cleanup.current(), []);

  const upload = useCallback(
    async (localId: string) => {
      setPhase("uploading");
      setProgress(0);
      setError(null);
      try {
        const meetingId = await uploadRecording(localId, setProgress);
        router.push(`/meetings/${meetingId}`);
      } catch (err) {
        const msg = (err as Error).message;
        setError(
          msg === "upload_blocked"
            ? "The upload was interrupted. Your recording is saved in this browser; try again below."
            : msg === "no_audio_recorded"
              ? "No audio was recorded."
              : `${friendlyError(err)} Your recording is saved in this browser; try again below.`,
        );
        setPhase("setup");
        refreshPending();
      }
    },
    [router, refreshPending],
  );

  const finish = useCallback(async () => {
    const s = session.current;
    const rec = local.current;
    if (!s || !rec) return;
    await s.stop();
    cleanup.current();
    const stopped: LocalRecording = { ...rec, segments: s.segments, endedAt: Date.now(), stage: "stopped" };
    local.current = stopped;
    await saveRecording(stopped);
    session.current = null;
    await upload(stopped.localId);
  }, [upload]);

  const start = async () => {
    setError(null);
    setPhase("starting");
    let mic: MediaStream | null = null;
    let tab: MediaStream | null = null;
    try {
      mic = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      });
      if (mode === "online") {
        tab = await navigator.mediaDevices.getDisplayMedia({
          video: { displaySurface: "browser" },
          audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false, suppressLocalAudioPlayback: false },
          preferCurrentTab: false,
          selfBrowserSurface: "exclude",
          surfaceSwitching: "exclude",
          systemAudio: "exclude",
        } as DisplayMediaStreamOptions);
        if (!tab.getAudioTracks().length) {
          tab.getTracks().forEach((t) => t.stop());
          mic.getTracks().forEach((t) => t.stop());
          setError('No meeting sound was shared. Choose the meeting tab and turn on "Also share tab audio".');
          setPhase("setup");
          return;
        }
        // Keep the video track (stopping it can end the capture) but don't use it.
        tab.getVideoTracks().forEach((t) => (t.enabled = false));
      }
    } catch (err) {
      mic?.getTracks().forEach((t) => t.stop());
      tab?.getTracks().forEach((t) => t.stop());
      const name = (err as Error).name;
      setError(
        name === "NotAllowedError"
          ? mode === "online"
            ? "Recording needs your microphone and the meeting tab. Allow both, or cancel sharing to stop."
            : "Recording needs microphone access. Allow it in your browser's site settings and try again."
          : "Could not start recording on this device.",
      );
      setPhase("setup");
      return;
    }

    const streams: Partial<Record<AudioTrack, MediaStream>> =
      mode === "online" ? { tab: new MediaStream(tab!.getAudioTracks()), mic } : { single: mic };
    const rec = newLocalRecording({ title: title.trim() || null, mode, pipelineMode: usePro ? "pro" : "free" });
    const localId = rec.localId;
    local.current = rec;
    await saveRecording(rec);

    // ?segmentMinutes=1 makes short segments for testing (spec P6.8 debug mode).
    const segMin = Number(new URLSearchParams(window.location.search).get("segmentMinutes"));
    const s = new RecordingSession(
      streams,
      {
        onChunk: (c) => {
          if (local.current && !local.current.mimeTypes[c.track]) {
            local.current = { ...local.current, mimeTypes: { ...local.current.mimeTypes, [c.track]: c.mimeType } };
            void saveRecording(local.current);
          }
          void addChunk({ localId, track: c.track, segment: c.segment, seq: c.seq, blob: c.blob });
        },
        onSegment: (info) => {
          if (local.current) {
            local.current = { ...local.current, segments: [...local.current.segments.filter((x) => x.segment !== info.segment), info] };
            void saveRecording(local.current);
          }
        },
        onAutoStop: (reason) => {
          toast(reason === "source_ended" ? "The shared tab stopped, so the recording ended." : "Recording reached the 3-hour limit.");
          void finishAfterAutoStop();
        },
      },
      segMin > 0 ? segMin * 60_000 : undefined,
    );
    session.current = s;

    let wakeLock: { release: () => Promise<void> } | null = null;
    try {
      wakeLock = await (navigator as Navigator & { wakeLock?: { request: (t: "screen") => Promise<{ release: () => Promise<void> }> } }).wakeLock?.request("screen") ?? null;
    } catch {
      wakeLock = null;
    }
    const timer = setInterval(() => setElapsed(s.recordedMs()), 500);
    cleanup.current = () => {
      clearInterval(timer);
      mic?.getTracks().forEach((t) => t.stop());
      tab?.getTracks().forEach((t) => t.stop());
      void wakeLock?.release().catch(() => {});
      setMicStream(null);
      setTabStream(null);
    };
    setMicStream(mic);
    setTabStream(tab);
    try {
      s.start();
    } catch {
      cleanup.current();
      await deleteRecording(localId);
      setError("This browser can't record audio. Try Chrome, Edge or Safari.");
      setPhase("setup");
      return;
    }
    setElapsed(0);
    setPhase("recording");
  };

  // The session already stopped itself; save and upload.
  const finishAfterAutoStop = async () => {
    const s = session.current;
    const rec = local.current;
    if (!s || !rec) return;
    cleanup.current();
    const stopped: LocalRecording = { ...rec, segments: s.segments, endedAt: Date.now(), stage: "stopped" };
    local.current = stopped;
    await saveRecording(stopped);
    session.current = null;
    await upload(stopped.localId);
  };

  const ackConsent = async () => {
    try {
      await api("/api/profile", { method: "PATCH", body: { consentAck: true, freeModeNoticeAck: true } });
    } catch (err) {
      toast.error(friendlyError(err));
    }
  };

  if (!profile) return <p className="text-sm text-muted-foreground">Loading…</p>;
  if (!profile.consentAckAt) return <ConsentNotice onAccept={ackConsent} />;

  const active = phase === "recording" || phase === "paused";

  return (
    <div className="space-y-4">
      {!active && phase !== "uploading" && (
        <Card>
          <CardContent className="space-y-5">
            <div className="grid gap-2 sm:grid-cols-2" role="radiogroup" aria-label="What are you recording?">
              {(
                [
                  { value: "in_person", icon: MicIcon, title: "In-person meeting", text: "Records your microphone. Works on phones too." },
                  { value: "online", icon: MonitorIcon, title: "Online meeting", text: "Your microphone plus the meeting tab's sound. Chrome or Edge on a computer." },
                ] as const
              ).map((o) => {
                const disabled = o.value === "online" && !onlineSupported;
                return (
                  <button
                    key={o.value}
                    type="button"
                    role="radio"
                    aria-checked={mode === o.value}
                    disabled={disabled || phase === "starting"}
                    onClick={() => setMode(o.value)}
                    className={cn(
                      "flex gap-3 rounded-lg border p-3 text-left disabled:opacity-50",
                      mode === o.value ? "border-primary ring-2 ring-primary/20" : "hover:bg-muted/50",
                    )}
                  >
                    <o.icon className="mt-0.5 size-5 shrink-0" aria-hidden />
                    <span>
                      <span className="block text-sm font-medium">{o.title}</span>
                      <span className="block text-sm text-muted-foreground">
                        {disabled ? "Needs Chrome or Edge on a computer." : o.text}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
            {mode === "online" && (
              <p className="rounded-md bg-muted/60 p-3 text-sm">
                When asked, choose the <strong>meeting tab</strong> and turn on <strong>Also share tab audio</strong>. Use
                headphones for the clearest recording.
              </p>
            )}
            <div className="space-y-2">
              <Label htmlFor="title">Title (optional)</Label>
              <Input id="title" value={title} maxLength={200} onChange={(e) => setTitle(e.target.value)} placeholder="For example: Weekly sales meeting" />
            </div>
            {config?.proAvailable && (
              <div className="flex items-center justify-between gap-4 rounded-lg border p-3">
                <div>
                  <p className="text-sm font-medium">Use Pro for this meeting</p>
                  <p className="text-sm text-muted-foreground">Best accuracy and speaker labels.</p>
                </div>
                <Switch checked={usePro} onCheckedChange={(v: boolean) => setUsePro(v)} aria-label="Use Pro" />
              </div>
            )}
            {error && <p className="text-sm text-destructive">{error}</p>}
            <Button size="lg" onClick={start} disabled={phase === "starting"}>
              {phase === "starting" ? "Starting…" : "Start recording"}
            </Button>
          </CardContent>
        </Card>
      )}

      {active && (
        <Card>
          <CardContent className="space-y-5">
            <div className="flex items-center gap-3">
              <span className={cn("size-3 rounded-full", phase === "recording" ? "animate-pulse bg-red-600" : "bg-muted-foreground")} aria-hidden />
              <span className="text-sm font-medium">{phase === "recording" ? "Recording" : "Paused"}</span>
              <span className="ml-auto font-mono text-2xl tabular-nums">{clock(elapsed)}</span>
            </div>
            <div className="grid gap-3">
              <LevelBar label="Your microphone" level={micLevel} />
              {mode === "online" && <LevelBar label="Meeting audio" level={tabLevel} />}
            </div>
            <p className="text-sm text-muted-foreground">Keep this tab open until you stop. The recording is saved in this browser as you go.</p>
            <div className="flex flex-wrap gap-2">
              {phase === "recording" ? (
                <Button variant="outline" onClick={() => { session.current?.pause(); setPhase("paused"); }}>
                  <PauseIcon /> Pause
                </Button>
              ) : (
                <Button variant="outline" onClick={() => { session.current?.resume(); setPhase("recording"); }}>
                  <PlayIcon /> Resume
                </Button>
              )}
              <Button variant="destructive" onClick={() => void finish()}>
                <SquareIcon /> Stop and get minutes
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {phase === "uploading" && (
        <Card>
          <CardContent className="space-y-3">
            <p className="text-sm font-medium">Uploading… {progress}%</p>
            <div className="h-2 w-full overflow-hidden rounded-full bg-muted" role="progressbar" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100}>
              <div className="h-full bg-primary transition-[width]" style={{ width: `${progress}%` }} />
            </div>
          </CardContent>
        </Card>
      )}

      {!active && phase !== "uploading" && pending.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Not uploaded yet</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {pending.map((r) => {
              const ms = r.segments.reduce((s, x) => s + x.durationMs, 0);
              return (
                <div key={r.localId} className="flex flex-wrap items-center gap-3 rounded-md border p-3 text-sm">
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{r.title || (r.mode === "online" ? "Online meeting" : "In-person meeting")}</p>
                    <p className="text-muted-foreground">
                      {new Date(r.startedAt).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })}
                      {ms ? ` · ${clock(ms)}` : r.stage === "recording" ? " · interrupted" : ""}
                    </p>
                  </div>
                  <Button size="sm" onClick={() => void upload(r.localId)}>
                    Upload now
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={async () => {
                      if (!confirm("Discard this recording? It can't be recovered.")) return;
                      await deleteRecording(r.localId);
                      refreshPending();
                    }}
                  >
                    Discard
                  </Button>
                </div>
              );
            })}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
