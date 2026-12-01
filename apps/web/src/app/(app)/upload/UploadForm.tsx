"use client";

import { AUDIO_TYPES, MAX_UPLOAD_BYTES, audioExt } from "@aminute/shared";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { useAuth } from "@/components/auth/AuthProvider";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { api, friendlyError } from "@/lib/api/client";

type Config = { proAvailable: boolean; defaultMode: "free" | "pro" };
type Step = "idle" | "creating" | "uploading" | "starting";

function todayLocal(): string {
  const d = new Date();
  return new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
}

/** Reads the audio duration in the browser; null if the browser can't tell within 5 seconds. */
function readDurationMs(file: File): Promise<number | null> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const audio = new Audio();
    const done = (v: number | null) => {
      URL.revokeObjectURL(url);
      resolve(v);
    };
    const timer = setTimeout(() => done(null), 5000);
    audio.preload = "metadata";
    audio.onloadedmetadata = () => {
      clearTimeout(timer);
      done(Number.isFinite(audio.duration) ? Math.round(audio.duration * 1000) : null);
    };
    audio.onerror = () => {
      clearTimeout(timer);
      done(null);
    };
    audio.src = url;
  });
}

/** PUT straight to storage with progress. Status 0 means the browser blocked it (network or CORS). */
function putWithProgress(url: string, file: File, contentType: string, onProgress: (pct: number) => void): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", url);
    xhr.setRequestHeader("Content-Type", contentType);
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(Math.round((e.loaded / e.total) * 100));
    xhr.onload = () => (xhr.status >= 200 && xhr.status < 300 ? resolve() : reject(new Error(`upload_http_${xhr.status}`)));
    xhr.onerror = () => reject(new Error("upload_blocked"));
    xhr.send(file);
  });
}

export function UploadForm() {
  const { user } = useAuth();
  const router = useRouter();
  const [config, setConfig] = useState<Config | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState("");
  // Empty until chosen; submit uses today (a date can't be prerendered).
  const [date, setDate] = useState("");
  const [usePro, setUsePro] = useState(false);
  const [step, setStep] = useState<Step>("idle");
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    api<Config>("/api/config").then(
      (c) => {
        setConfig(c);
        setUsePro(c.proAvailable && c.defaultMode === "pro");
      },
      () => setConfig({ proAvailable: false, defaultMode: "free" }),
    );
  }, [user]);

  const pick = (f: File | null) => {
    setError(null);
    if (!f) return setFile(null);
    if (!audioExt(f.name, f.type)) return setError("Choose an MP3, M4A, WAV, WebM or OGG audio file.");
    if (f.size > MAX_UPLOAD_BYTES) return setError("That file is over 50 MB. Choose a shorter recording.");
    setFile(f);
    if (!title) setTitle(f.name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ").slice(0, 200));
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!file) return;
    const ext = audioExt(file.name, file.type)!;
    const contentType = AUDIO_TYPES[ext];
    setError(null);
    setProgress(0);
    let corsResult = "ok";
    try {
      setStep("creating");
      const durationMs = await readDurationMs(file);
      // Midday local time on the chosen date keeps the date right in any time zone.
      const startedAt = new Date(`${date || todayLocal()}T12:00:00`).toISOString();
      const { id } = await api<{ id: string }>("/api/meetings", {
        body: {
          mode: "upload",
          pipelineMode: usePro ? "pro" : "free",
          title: title.trim() || null,
          startedAt,
          durationSeconds: durationMs ? Math.round(durationMs / 1000) : null,
        },
      });
      const { files, storageCors } = await api<{ files: { url: string; contentType: string }[]; storageCors: string }>(
        `/api/meetings/${id}/upload-urls`,
        { body: { files: [{ track: "single", segment: 0, contentType }] } },
      );
      corsResult = storageCors;
      setStep("uploading");
      await putWithProgress(files[0]!.url, file, files[0]!.contentType, setProgress);
      setStep("starting");
      await api(`/api/meetings/${id}/audio-files`, {
        body: { track: "single", segment: 0, offsetMs: 0, durationMs, contentType },
      });
      await api(`/api/meetings/${id}/uploaded`, { body: {} });
      await api(`/api/meetings/${id}/process`, { body: {} });
      router.push(`/meetings/${id}`);
    } catch (err) {
      const msg = (err as Error).message;
      setError(
        msg === "upload_blocked"
          ? corsResult === "missing_writeBuckets"
            ? "Upload blocked: the storage bucket doesn't allow uploads from this site yet, and the B2 key in Vercel can't change that (it needs the writeBuckets permission). Use a B2 key for all buckets with Read and Write access, then try again."
            : corsResult !== "ok"
              ? `Upload blocked: the storage bucket's upload permissions could not be set (${corsResult}).`
              : "The upload was blocked. Check your connection and try again."
          : msg.startsWith("upload_http_")
            ? `Storage refused the upload (${msg.slice(12)}). Please try again.`
            : friendlyError(err),
      );
      setStep("idle");
    }
  };

  const busy = step !== "idle";
  const label = { idle: "Upload and get minutes", creating: "Preparing…", uploading: `Uploading… ${progress}%`, starting: "Starting…" }[step];

  return (
    <Card>
      <CardContent>
        <form onSubmit={submit} className="space-y-5">
          <div className="space-y-2">
            <Label htmlFor="file">Audio file</Label>
            <Input
              id="file"
              type="file"
              accept=".mp3,.m4a,.wav,.webm,.ogg,audio/*"
              disabled={busy}
              onChange={(e) => pick(e.target.files?.[0] ?? null)}
            />
            <p className="text-sm text-muted-foreground">MP3, M4A, WAV, WebM or OGG, up to 50 MB.</p>
          </div>
          <div className="grid gap-4 sm:grid-cols-[1fr_180px]">
            <div className="space-y-2">
              <Label htmlFor="title">Title (optional)</Label>
              <Input id="title" value={title} maxLength={200} disabled={busy} onChange={(e) => setTitle(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="date">Meeting date</Label>
              <Input id="date" type="date" value={date} disabled={busy} onChange={(e) => setDate(e.target.value)} aria-describedby="date-hint" />
              <p id="date-hint" className="text-xs text-muted-foreground">Leave empty for today.</p>
            </div>
          </div>
          {config?.proAvailable && (
            <div className="flex items-center justify-between gap-4 rounded-lg border p-3">
              <div>
                <p className="text-sm font-medium">Use Pro for this meeting</p>
                <p className="text-sm text-muted-foreground">Best accuracy and speaker labels. Recommended for client meetings.</p>
              </div>
              <Switch checked={usePro} onCheckedChange={(v: boolean) => setUsePro(v)} disabled={busy} aria-label="Use Pro" />
            </div>
          )}
          {step === "uploading" && (
            <div className="h-2 w-full overflow-hidden rounded-full bg-muted" role="progressbar" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100}>
              <div className="h-full bg-primary transition-[width]" style={{ width: `${progress}%` }} />
            </div>
          )}
          {error && <p className="text-sm text-destructive">{error}</p>}
          <Button type="submit" className="btn-lime h-11 w-full rounded-full px-6 sm:w-auto" disabled={!file || busy}>
            {label}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
