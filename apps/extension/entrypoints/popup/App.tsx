import { APP_NAME, baseMimeType } from "@aminute/shared";
import { buildFiles, listRecordings, type LocalRecording } from "@aminute/shared/browser";
import { signInWithCustomToken, signOut, type User } from "firebase/auth/web-extension";
import { ArrowUpRightIcon, CheckIcon, DownloadIcon, HeadphonesIcon, LogOutIcon, MicIcon, MonitorIcon, PauseIcon, PlayIcon, RefreshCwIcon, SquareIcon, ZapIcon } from "lucide-react";
import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from "react";
import { api, friendlyError } from "@/lib/api";
import { APP_URL } from "@/lib/config";
import { extAuth } from "@/lib/firebase";
import { IDLE_STATE, recordedMs, send, type Message, type RecorderState } from "@/lib/messages";

type Me = { email: string | null; fullName: string | null; consentAck: boolean; freeModeNoticeAck: boolean };
type RecentMeeting = { id: string; title: string | null; status: string; createdAt: string };

const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");
const openTab = (url: string) => chrome.tabs.create({ url });
const clock = (ms: number) => {
  const s = Math.floor(ms / 1000);
  return [Math.floor(s / 3600), Math.floor((s % 3600) / 60), s % 60].map((n) => String(n).padStart(2, "0")).join(":");
};
const STATUS_LABEL: Record<string, string> = {
  uploading: "Uploading",
  uploaded: "Uploaded",
  transcribing: "Transcribing",
  summarizing: "Writing minutes",
  ready: "Ready",
  failed: "Failed",
  recording: "Recording",
};

function Shell({ children, user, onSignOut }: { children: ReactNode; user?: User | null; onSignOut?: () => void }) {
  return (
    <div className="flex w-[360px] flex-col gap-4 p-4">
      <header className="flex items-center gap-2.5">
        <span className="grid size-8 place-items-center rounded-[10px] bg-lime text-ink shadow-[0_0_20px_-4px_rgb(217_255_71/60%)]">
          <ZapIcon className="size-4 fill-current" />
        </span>
        <span className="font-semibold tracking-[-0.03em]">{APP_NAME}</span>
        {user && (
          <button onClick={onSignOut} title={`Signed in as ${user.email ?? ""}. Sign out`} className="ml-auto rounded-full p-1.5 text-muted-foreground hover:bg-white/5 hover:text-foreground">
            <LogOutIcon className="size-4" />
          </button>
        )}
      </header>
      {children}
    </div>
  );
}

function SignIn() {
  const [step, setStep] = useState<"email" | "code">("email");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const sendCode = async (e?: FormEvent) => {
    e?.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await api("/api/auth/send-code", { body: { email } });
      setStep("code");
    } catch (err) {
      setError(friendlyError(err));
    } finally {
      setBusy(false);
    }
  };
  const verify = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const { customToken } = await api<{ customToken: string }>("/api/auth/verify-code", { body: { email, code } });
      await signInWithCustomToken(extAuth(), customToken);
    } catch (err) {
      setError(friendlyError(err));
      setBusy(false);
    }
  };

  return (
    <div className="surface animate-rise space-y-4 rounded-2xl p-4">
      <div>
        <h1 className="text-lg font-semibold tracking-[-0.03em]">Sign in</h1>
        <p className="text-sm text-muted-foreground">{step === "email" ? "We'll email you a 6-digit code." : `Enter the code sent to ${email}.`}</p>
      </div>
      {step === "email" ? (
        <form onSubmit={sendCode} className="space-y-3">
          <input id="email" type="email" required autoFocus value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" className="h-10 w-full rounded-xl border border-white/12 bg-black/30 px-3 text-sm outline-none focus:border-lime/60" />
          {error && <p className="text-sm text-danger">{error}</p>}
          <button disabled={busy || !email} className="btn-lime h-10 w-full rounded-full text-sm font-semibold">
            {busy ? "Sending…" : "Email me a code"}
          </button>
        </form>
      ) : (
        <form onSubmit={verify} className="space-y-3">
          <input id="code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} autoFocus value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} placeholder="123456" className="h-12 w-full rounded-xl border border-white/12 bg-black/30 text-center font-mono text-xl tracking-[0.5em] outline-none focus:border-lime/60" />
          {error && <p className="text-sm text-danger">{error}</p>}
          <button disabled={busy || code.length !== 6} className="btn-lime h-10 w-full rounded-full text-sm font-semibold">
            {busy ? "Signing in…" : "Sign in"}
          </button>
          <div className="flex justify-between text-xs text-muted-foreground">
            <button type="button" onClick={() => setStep("email")} className="hover:text-foreground">Use another email</button>
            <button type="button" onClick={() => void sendCode()} className="hover:text-foreground">Send a new code</button>
          </div>
        </form>
      )}
    </div>
  );
}

/** P5.5: recording consent and the Free mode note, once per account. */
function Notices({ onDone }: { onDone: () => void }) {
  const [busy, setBusy] = useState(false);
  const accept = async () => {
    setBusy(true);
    try {
      await api("/api/profile", { method: "PATCH", body: { consentAck: true, freeModeNoticeAck: true } });
      onDone();
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="surface animate-rise space-y-3 rounded-2xl p-4 text-sm leading-6">
      <h1 className="text-lg font-semibold tracking-[-0.03em]">Before you record</h1>
      <p className="text-muted-foreground">
        Recording laws differ between countries and organisations. You are responsible for telling people that you are recording and for getting
        their consent where it is required. {APP_NAME} does not notify other participants.
      </p>
      <p className="text-muted-foreground">Recordings are stored privately in your account and deleted automatically after the period you choose in Settings.</p>
      <div className="rounded-xl border border-lime/20 bg-lime/5 p-3">
        <p className="font-medium">About Free mode</p>
        <p className="text-muted-foreground">
          Free mode uses free services from Groq and Google. Google&apos;s free tier may use what you send to improve its products. For client or
          confidential meetings, use Pro mode.
        </p>
      </div>
      <button onClick={accept} disabled={busy} className="btn-lime h-10 w-full rounded-full text-sm font-semibold">
        I understand
      </button>
    </div>
  );
}

function Levels({ mic, tab, online }: { mic: number; tab: number; online: boolean }) {
  const Bar = ({ label, level }: { label: string; level: number }) => (
    <div className="space-y-1">
      <div className="flex justify-between text-[11px] text-muted-foreground">
        <span>{label}</span>
        <span className={level > 0.05 ? "text-lime" : ""}>{level > 0.05 ? "Hearing sound" : "Quiet"}</span>
      </div>
      <div className="flex h-7 items-center gap-[2px]">
        {Array.from({ length: 32 }, (_, i) => {
          const h = Math.max(0.1, Math.min(1, level * 1.6 * (0.35 + 0.65 * Math.abs(Math.sin(i * 1.7)))));
          return <span key={i} className="w-full rounded-full bg-lime/80 transition-[height] duration-200" style={{ height: `${h * 100}%`, opacity: 0.35 + h * 0.65 }} />;
        })}
      </div>
    </div>
  );
  return (
    <div className="space-y-3">
      <Bar label="Your microphone" level={mic} />
      {online && <Bar label="Meeting audio" level={tab} />}
    </div>
  );
}

export default function App() {
  const [user, setUser] = useState<User | null | undefined>(undefined);
  const [me, setMe] = useState<Me | null>(null);
  const [micGranted, setMicGranted] = useState<boolean | null>(null);
  const [rec, setRec] = useState<RecorderState>(IDLE_STATE);
  const [levels, setLevels] = useState({ mic: 0, tab: 0 });
  const [progress, setProgress] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  const [mode, setMode] = useState<"online" | "in_person">("online");
  const [title, setTitle] = useState("");
  const [tab, setTab] = useState<chrome.tabs.Tab | null>(null);
  const [proAvailable, setProAvailable] = useState(false);
  const [usePro, setUsePro] = useState(false);
  const [recent, setRecent] = useState<RecentMeeting[]>([]);
  const [pending, setPending] = useState<LocalRecording[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => extAuth().onAuthStateChanged((u) => setUser(u)), []);

  // Recorder state from the service worker, kept live.
  useEffect(() => {
    void send<RecorderState>({ type: "GET_STATE" }).then((s) => s && setRec(s));
    const onStorage = (changes: Record<string, chrome.storage.StorageChange>, area: string) => {
      if (area === "session" && changes.recorder?.newValue) setRec({ ...IDLE_STATE, ...(changes.recorder.newValue as RecorderState) });
    };
    const onMessage = (m: Message) => {
      if (m.type === "LEVELS") setLevels({ mic: m.mic, tab: m.tab });
      if (m.type === "UPLOAD_PROGRESS") setProgress(m.pct);
    };
    chrome.storage.onChanged.addListener(onStorage);
    chrome.runtime.onMessage.addListener(onMessage);
    const t = setInterval(() => setNow(Date.now()), 500);
    return () => {
      chrome.storage.onChanged.removeListener(onStorage);
      chrome.runtime.onMessage.removeListener(onMessage);
      clearInterval(t);
    };
  }, []);

  const refresh = useCallback(async () => {
    const [meRes, cfg, list] = await Promise.all([
      api<Me>("/api/me"),
      api<{ proAvailable: boolean; defaultMode: "free" | "pro" }>("/api/config").catch(() => ({ proAvailable: false, defaultMode: "free" as const })),
      api<{ meetings: RecentMeeting[] }>("/api/meetings?limit=5").catch(() => ({ meetings: [] })),
    ]);
    setMe(meRes);
    setProAvailable(cfg.proAvailable);
    setUsePro(cfg.proAvailable && cfg.defaultMode === "pro");
    setRecent(list.meetings);
    setPending((await listRecordings()).filter((r) => r.stage !== "recording" || r.localId !== rec.localId));
  }, [rec.localId]);

  useEffect(() => {
    if (!user) return;
    void refresh().catch((err) => setError(friendlyError(err)));
    void navigator.permissions.query({ name: "microphone" as PermissionName }).then((p) => setMicGranted(p.state === "granted"), () => setMicGranted(false));
    void chrome.tabs.query({ active: true, currentWindow: true }).then(([t]) => {
      setTab(t ?? null);
      if (t?.title) setTitle(t.title.slice(0, 200));
    });
  }, [user, refresh]);

  // P7.8: keep processing moving while the popup is open.
  useEffect(() => {
    if (rec.status !== "processing" || !rec.meetingId) return;
    const sync = () => void api(`/api/meetings/${rec.meetingId}/sync`, { body: {} }).catch(() => {});
    sync();
    const t = setInterval(sync, 30_000);
    return () => clearInterval(t);
  }, [rec.status, rec.meetingId]);

  const tabUrl = tab?.url ?? "";
  const recordable = /^https?:\/\//.test(tabUrl) && !/^https:\/\/chrome\.google\.com\/webstore/.test(tabUrl);

  const start = async () => {
    setError(null);
    try {
      let streamId: string | undefined;
      if (mode === "online") {
        if (!tab?.id || !recordable) return setError("This page can't be recorded. Open your meeting tab first.");
        // P6.3: needs the popup's user gesture, so it's done here and passed on.
        streamId = await chrome.tabCapture.getMediaStreamId({ targetTabId: tab.id });
      }
      await send({
        type: "START",
        request: { mode, title: title.trim() || null, pipelineMode: usePro ? "pro" : "free", streamId, tabUrl: mode === "online" ? tabUrl : undefined },
      });
    } catch (err) {
      setError((err as Error).message?.includes("active stream") ? "This tab is already being recorded." : "Couldn't start recording on this tab.");
    }
  };

  const downloadPending = async (r: LocalRecording) => {
    for (const f of await buildFiles(r)) {
      const a = document.createElement("a");
      a.href = URL.createObjectURL(f.blob);
      a.download = `${(r.title || "recording").replace(/[^\w\- ]+/g, "")}-${f.track}-${f.segment}.${baseMimeType(f.contentType).split("/")[1] === "mp4" ? "m4a" : "webm"}`;
      a.click();
    }
  };

  const signOutAll = async () => {
    await signOut(extAuth());
    setMe(null);
  };

  if (user === undefined) return <Shell><p className="text-sm text-muted-foreground">Loading…</p></Shell>;
  if (!user) return <Shell><SignIn /></Shell>;
  if (!me) return <Shell user={user} onSignOut={signOutAll}>{error ? <p className="text-sm text-danger">{error}</p> : <p className="text-sm text-muted-foreground">Loading…</p>}</Shell>;
  if (!me.consentAck || !me.freeModeNoticeAck) return <Shell user={user} onSignOut={signOutAll}><Notices onDone={() => void refresh()} /></Shell>;

  const active = rec.status === "recording" || rec.status === "paused";
  const elapsed = recordedMs(rec, now);

  return (
    <Shell user={user} onSignOut={signOutAll}>
      {active && (
        <section className="surface animate-rise space-y-4 rounded-2xl p-4">
          <div className="flex flex-col items-center gap-2 text-center">
            <span className={cx("grid size-14 place-items-center rounded-full", rec.status === "recording" ? "animate-pulse-ring bg-red-500 text-white" : "bg-white/10")}>
              {rec.status === "recording" ? <MicIcon className="size-6" /> : <PauseIcon className="size-6" />}
            </span>
            <span className="text-xs font-medium tracking-wide">{rec.status === "recording" ? "Recording" : "Paused"}</span>
            <span className="font-mono text-4xl font-medium tabular-nums">{clock(elapsed)}</span>
            {rec.title && <span className="max-w-full truncate text-xs text-muted-foreground">{rec.title}</span>}
          </div>
          <Levels mic={levels.mic} tab={levels.tab} online={rec.mode === "online"} />
          <div className="flex gap-2">
            {rec.status === "recording" ? (
              <button onClick={() => void send({ type: "PAUSE" })} className="flex h-10 flex-1 items-center justify-center gap-1.5 rounded-full border border-white/12 text-sm font-medium hover:bg-white/5"><PauseIcon className="size-4" /> Pause</button>
            ) : (
              <button onClick={() => void send({ type: "RESUME" })} className="flex h-10 flex-1 items-center justify-center gap-1.5 rounded-full border border-white/12 text-sm font-medium hover:bg-white/5"><PlayIcon className="size-4" /> Resume</button>
            )}
            <button onClick={() => void send({ type: "STOP" })} className="btn-lime flex h-10 flex-1 items-center justify-center gap-1.5 rounded-full text-sm font-semibold"><SquareIcon className="size-4" /> Stop</button>
          </div>
          <p className="text-center text-[11px] text-muted-foreground">You can close this popup. Recording continues until you stop or the meeting tab closes.</p>
        </section>
      )}

      {rec.status === "starting" && <p className="surface rounded-2xl p-4 text-sm">Starting…</p>}

      {rec.status === "uploading" && (
        <section className="surface animate-rise space-y-2 rounded-2xl p-4">
          <p className="text-sm font-medium">Uploading… {Math.max(progress, rec.progress)}%</p>
          <div className="h-1.5 overflow-hidden rounded-full bg-white/10"><div className="h-full bg-lime transition-[width]" style={{ width: `${Math.max(progress, rec.progress)}%` }} /></div>
        </section>
      )}

      {rec.status === "processing" && rec.meetingId && (
        <section className="surface animate-rise space-y-3 rounded-2xl border-lime/25 p-4">
          <p className="flex items-center gap-2 text-sm font-medium"><CheckIcon className="size-4 text-lime" /> Processing</p>
          <p className="text-sm text-muted-foreground">You&apos;ll get an email when the minutes are ready.</p>
          <div className="flex gap-2">
            <button onClick={() => void openTab(`${APP_URL}/meetings/${rec.meetingId}`)} className="btn-lime flex h-9 flex-1 items-center justify-center gap-1.5 rounded-full text-sm font-semibold">Open in dashboard <ArrowUpRightIcon className="size-4" /></button>
            <button onClick={() => void send({ type: "STATE", patch: { status: "idle", meetingId: null } })} className="h-9 rounded-full border border-white/12 px-4 text-sm hover:bg-white/5">New</button>
          </div>
        </section>
      )}

      {rec.status === "error" && (
        <p className="rounded-xl bg-danger/10 p-3 text-sm text-danger">
          {rec.error === "mic_permission" ? "The microphone is blocked. Allow it and try again." : "Recording couldn't start. Try again."}
        </p>
      )}

      {!active && rec.status !== "starting" && rec.status !== "uploading" && rec.status !== "processing" && (
        micGranted === false ? (
          <section className="surface animate-rise space-y-3 rounded-2xl p-4">
            <h1 className="text-lg font-semibold tracking-[-0.03em]">Allow your microphone</h1>
            <p className="text-sm text-muted-foreground">Chrome needs your permission once before {APP_NAME} can record.</p>
            <button onClick={() => void openTab(chrome.runtime.getURL("/permission.html"))} className="btn-lime h-10 w-full rounded-full text-sm font-semibold">Allow microphone</button>
          </section>
        ) : (
          <section className="surface animate-rise space-y-3 rounded-2xl p-4">
            <div className="grid grid-cols-2 gap-1 rounded-xl bg-black/30 p-1" role="radiogroup" aria-label="What are you recording?">
              {([
                { v: "online", icon: MonitorIcon, label: "Online (this tab)" },
                { v: "in_person", icon: MicIcon, label: "In person" },
              ] as const).map((o) => (
                <button key={o.v} role="radio" aria-checked={mode === o.v} onClick={() => setMode(o.v)} className={cx("flex h-9 items-center justify-center gap-1.5 rounded-lg text-xs font-medium transition-colors", mode === o.v ? "bg-white/10 text-foreground ring-1 ring-white/10" : "text-muted-foreground hover:text-foreground")}>
                  <o.icon className="size-3.5" /> {o.label}
                </button>
              ))}
            </div>
            <input aria-label="Title" value={title} maxLength={200} onChange={(e) => setTitle(e.target.value)} placeholder="Meeting title (optional)" className="h-10 w-full rounded-xl border border-white/12 bg-black/30 px-3 text-sm outline-none focus:border-lime/60" />
            {mode === "online" && (
              recordable ? (
                <p className="flex items-center gap-2 rounded-xl bg-white/[0.03] p-2.5 text-xs text-muted-foreground"><HeadphonesIcon className="size-4 shrink-0 text-lime" /> Use headphones for the clearest recording.</p>
              ) : (
                <p className="rounded-xl bg-danger/10 p-2.5 text-xs text-danger">This page can&apos;t be recorded. Open your meeting tab, then click {APP_NAME} again.</p>
              )
            )}
            {proAvailable && (
              <label className="flex items-center justify-between gap-3 text-sm">
                <span>Use Pro for this meeting</span>
                <input type="checkbox" checked={usePro} onChange={(e) => setUsePro(e.target.checked)} className="size-4 accent-[#d9ff47]" />
              </label>
            )}
            {error && <p className="text-sm text-danger">{error}</p>}
            <button onClick={start} disabled={micGranted === null || (mode === "online" && !recordable)} className="btn-lime flex h-11 w-full items-center justify-center gap-2 rounded-full text-sm font-semibold">
              <MicIcon className="size-4" /> Start recording
            </button>
          </section>
        )
      )}

      {pending.length > 0 && !active && rec.status !== "uploading" && (
        <section className="space-y-2">
          <p className="text-xs font-semibold tracking-[0.14em] text-muted-foreground uppercase">Waiting to upload ({pending.length})</p>
          {pending.map((r) => (
            <div key={r.localId} className="surface flex items-center gap-2 rounded-xl p-2.5 text-sm">
              <span className="min-w-0 flex-1 truncate">{r.title || "Untitled meeting"}</span>
              <button onClick={() => void downloadPending(r)} title="Download audio" className="rounded-full p-1.5 text-muted-foreground hover:bg-white/5 hover:text-foreground"><DownloadIcon className="size-4" /></button>
            </div>
          ))}
          <button onClick={() => void send({ type: "UPLOAD_PENDING" })} className="flex h-9 w-full items-center justify-center gap-1.5 rounded-full border border-white/12 text-sm hover:bg-white/5"><RefreshCwIcon className="size-3.5" /> Retry now</button>
        </section>
      )}

      {recent.length > 0 && !active && (
        <section className="space-y-1.5">
          <p className="text-xs font-semibold tracking-[0.14em] text-muted-foreground uppercase">Latest meetings</p>
          {recent.map((m) => (
            <button key={m.id} onClick={() => void openTab(`${APP_URL}/meetings/${m.id}`)} className="flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-left text-sm hover:bg-white/5">
              <span className="min-w-0 flex-1 truncate">{m.title || "Untitled meeting"}</span>
              <span className={cx("rounded-full px-2 py-0.5 text-[10px] font-semibold", m.status === "ready" ? "bg-lime text-ink" : m.status === "failed" ? "bg-danger/15 text-danger" : "bg-white/8 text-muted-foreground")}>{STATUS_LABEL[m.status] ?? m.status}</span>
            </button>
          ))}
          <button onClick={() => void openTab(`${APP_URL}/meetings`)} className="w-full pt-1 text-center text-xs text-muted-foreground hover:text-foreground">All meetings →</button>
        </section>
      )}
    </Shell>
  );
}
