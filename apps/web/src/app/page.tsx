import type { Metadata } from "next";
import {
  ArrowDownRightIcon,
  ArrowRightIcon,
  CalendarCheckIcon,
  CheckIcon,
  ClockIcon,
  CopyIcon,
  FileDownIcon,
  FileTextIcon,
  LanguagesIcon,
  LockIcon,
  MailIcon,
  MicIcon,
  MonitorIcon,
  ShieldCheckIcon,
  SparklesIcon,
  Trash2Icon,
  UploadIcon,
  UserRoundCheckIcon,
  UsersIcon,
  WebhookIcon,
  ZapIcon,
} from "lucide-react";
import Link from "next/link";
import { Logo, LogoMark } from "@/components/brand/Logo";
import { HeroMock, Wave } from "@/components/landing/HeroMock";
import { LandingHeader } from "@/components/landing/LandingHeader";
import { PidginDemo } from "@/components/landing/PidginDemo";
import { Reveal } from "@/components/landing/Reveal";
import { Spotlight } from "@/components/landing/Spotlight";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "A Minute: meeting minutes, written for you",
  description:
    "Record online and in-person meetings and get clear minutes, highlights and action points in British English, even when the room spoke Pidgin.",
};

function Eyebrow({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <p className={cn("flex items-center gap-2 text-[11px] font-semibold tracking-[0.18em] text-lime uppercase", className)}>
      <ZapIcon className="size-3 fill-current" aria-hidden />
      {children}
    </p>
  );
}

function SectionTitle({ eyebrow, title, sub, center }: { eyebrow: string; title: React.ReactNode; sub?: string; center?: boolean }) {
  return (
    <Reveal className={cn("max-w-3xl space-y-4", center && "mx-auto text-center")}>
      <Eyebrow className={cn(center && "justify-center")}>{eyebrow}</Eyebrow>
      <h2 className="headline text-4xl font-semibold text-balance sm:text-5xl md:text-6xl">{title}</h2>
      {sub && <p className="text-base leading-7 text-pretty text-muted-foreground sm:text-lg">{sub}</p>}
    </Reveal>
  );
}

const PLATFORMS = [
  { icon: MonitorIcon, label: "Google Meet" },
  { icon: MonitorIcon, label: "Zoom (web)" },
  { icon: MonitorIcon, label: "Microsoft Teams (web)" },
  { icon: MonitorIcon, label: "Webex" },
  { icon: UsersIcon, label: "In-person meetings" },
  { icon: MicIcon, label: "Phone recordings" },
  { icon: UploadIcon, label: "MP3, M4A, WAV uploads" },
  { icon: MonitorIcon, label: "Any meeting in a browser tab" },
];

const FAQ = [
  {
    q: "Does a bot join my call?",
    a: "No. A Minute records from your own browser: your microphone, plus the meeting tab's sound for online calls. Nobody sees an extra participant.",
  },
  {
    q: "Which meetings can I record?",
    a: "Online meetings in Chrome or Edge on a computer (Google Meet, Zoom and Teams in the browser, Webex and others), in-person meetings from any modern browser including your phone, and recordings you upload (MP3, M4A, WAV, WebM, OGG up to 50 MB).",
  },
  {
    q: "Does it understand Nigerian English and Pidgin?",
    a: "Yes, on a best-effort basis. Transcription keeps what was said, and the minutes are written in clear British English with the meaning kept. Original wording is kept in the quote on each action point. Add names and terms in Settings so they're spelt right.",
  },
  {
    q: "How long is my audio kept?",
    a: "You choose 3, 7 or 30 days in Settings; audio is deleted automatically after that. Transcripts, minutes and action points stay until you delete the meeting, which removes everything.",
  },
  {
    q: "Is Free mode really free?",
    a: "Yes, within the free limits of Groq and Google Gemini. Google's free tier may use what you send to improve its products, so Free mode is best for your own meetings. Pro mode, for client and confidential meetings, uses providers that don't train on your data.",
  },
  {
    q: "Can I change the minutes?",
    a: "Yes. Rename speakers and regenerate, edit the summary and minutes, tick off action points, then download Word or PDF, email up to 10 people, or copy clean text for WhatsApp.",
  },
  {
    q: "Is there a Chrome extension?",
    a: "It's being built. Until then, record straight from the A Minute dashboard in your browser; it does the same job.",
  },
];

export default function Home() {
  return (
    <div className="relative isolate overflow-x-clip">
      <LandingHeader />

      {/* ---------- Hero ---------- */}
      <section className="relative px-4 pt-32 pb-20 sm:pt-40">
        <div className="grid-fade pointer-events-none absolute inset-0 -z-10" aria-hidden />
        <div className="lime-glow pointer-events-none absolute top-24 left-[8%] -z-10 size-[420px] animate-glow" aria-hidden />
        <div className="lime-glow pointer-events-none absolute top-64 right-[4%] -z-10 size-[320px] animate-glow opacity-60" style={{ animationDelay: "2s" }} aria-hidden />

        <div className="mx-auto max-w-5xl text-center">
          <Link
            href="/login?next=/record"
            className="animate-rise mx-auto inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.03] py-1 pr-3 pl-1 text-xs text-muted-foreground transition-colors hover:border-lime/40"
          >
            <span className="rounded-full bg-lime px-2 py-0.5 text-[10px] font-bold text-ink">NEW</span>
            Record straight from your browser
            <ArrowRightIcon className="size-3 text-lime" aria-hidden />
          </Link>
          <h1 className="headline mt-7 text-5xl font-semibold sm:text-7xl md:text-[5.6rem]">
            {["Every", "meeting,"].map((w, i) => (
              <span key={w} className="animate-rise inline-block pr-[0.22em]" style={{ animationDelay: `${120 + i * 90}ms` }}>
                {w}
              </span>
            ))}
            <br />
            <span className="animate-rise inline-block" style={{ animationDelay: "300ms" }}>
              minuted.
            </span>
            <br />
            <span className="animate-rise inline-block bg-gradient-to-r from-foreground/40 via-foreground/70 to-lime/80 bg-clip-text text-transparent" style={{ animationDelay: "420ms" }}>
              In about a minute.
            </span>
          </h1>
          <p className="animate-rise mx-auto mt-7 max-w-2xl text-base leading-7 text-pretty text-muted-foreground sm:text-lg" style={{ animationDelay: "560ms" }}>
            A Minute records your online and in-person meetings, then writes the minutes, highlights and action points, in
            clear British English, even when the room spoke Pidgin.
          </p>
          <div className="animate-rise mt-9 flex flex-col items-center justify-center gap-3 sm:flex-row" style={{ animationDelay: "680ms" }}>
            <Link href="/login?next=/record" className="btn-lime inline-flex h-12 items-center gap-2 rounded-full px-7 text-sm font-semibold">
              <MicIcon className="size-4" aria-hidden /> Start recording, it&apos;s free
            </Link>
            <a href="#how-it-works" className="inline-flex h-12 items-center gap-2 rounded-full border border-white/12 px-6 text-sm font-medium transition-colors hover:border-white/30 hover:bg-white/[0.04]">
              See how it works <ArrowDownRightIcon className="size-4" aria-hidden />
            </a>
          </div>
          <p className="animate-rise mt-5 text-xs text-muted-foreground" style={{ animationDelay: "760ms" }}>
            No bot joins your call · Works with Meet, Zoom, Teams &amp; in-person · Audio auto-deletes
          </p>
        </div>

        <div className="relative mx-auto mt-16 max-w-6xl" style={{ animation: "rise 1s var(--ease-out-expo) 0.9s both" }}>
          <div className="pointer-events-none absolute -top-6 -left-2 z-10 hidden animate-float lg:block">
            <span className="surface flex items-center gap-2 rounded-full bg-card/80 px-4 py-2 text-sm backdrop-blur">
              <span className="grid size-6 place-items-center rounded-full bg-lime text-ink">
                <MicIcon className="size-3.5" aria-hidden />
              </span>
              Live transcription
            </span>
          </div>
          <div className="pointer-events-none absolute -top-6 right-6 z-10 hidden animate-float lg:block" style={{ animationDelay: "1.4s" }}>
            <span className="surface flex items-center gap-2 rounded-full bg-card/80 px-4 py-2 text-sm backdrop-blur">
              <LanguagesIcon className="size-4 text-lime" aria-hidden /> Pidgin in, English minutes out
            </span>
          </div>
          <div className="pointer-events-none absolute -bottom-5 left-[18%] z-10 hidden animate-float lg:block" style={{ animationDelay: "2.6s" }}>
            <span className="surface flex items-center gap-2 rounded-full bg-card/80 px-4 py-2 text-sm backdrop-blur">
              <MailIcon className="size-4 text-lime" aria-hidden /> Minutes in your inbox
            </span>
          </div>
          <HeroMock />
        </div>
      </section>

      {/* ---------- Platforms marquee (a little unnecessary, a lot of fun) ---------- */}
      <section className="border-y border-white/5 py-8" aria-label="Works with">
        <p className="mb-5 text-center text-[11px] font-semibold tracking-[0.18em] text-muted-foreground uppercase">Works wherever you meet</p>
        <div className="relative overflow-hidden [mask-image:linear-gradient(90deg,transparent,black_12%,black_88%,transparent)]">
          <div className="flex w-max animate-marquee gap-10 hover:[animation-play-state:paused]">
            {[...PLATFORMS, ...PLATFORMS].map((p, i) => (
              <span key={i} className="flex items-center gap-2 text-sm whitespace-nowrap text-muted-foreground" aria-hidden={i >= PLATFORMS.length}>
                <p.icon className="size-4 text-lime/70" aria-hidden /> {p.label}
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* ---------- Features bento ---------- */}
      <section id="features" className="scroll-mt-24 px-4 py-28">
        <div className="mx-auto max-w-6xl space-y-14">
          <SectionTitle
            center
            eyebrow="Everything after you press record"
            title={
              <>
                Be present in the meeting.
                <br />
                <span className="text-foreground/50">Get perfect minutes after.</span>
              </>
            }
            sub="A Minute does the busywork from the first word to the last follow-up, so the secretary can take part too."
          />

          <div className="grid gap-4 md:grid-cols-6">
            <Reveal className="md:col-span-6">
              <Spotlight className="surface grid overflow-hidden rounded-3xl md:grid-cols-2">
                <div className="flex flex-col justify-center gap-4 p-8 sm:p-10">
                  <span className="font-mono text-xs text-muted-foreground">01</span>
                  <h3 className="headline text-3xl font-semibold sm:text-4xl">Captures every word, and who said it.</h3>
                  <p className="leading-7 text-muted-foreground">
                    Your microphone and the meeting tab are recorded as separate tracks, so the transcript knows what was
                    you and what was them. Echo and Whisper&apos;s phantom &ldquo;thank you&rdquo; lines are cleaned out.
                  </p>
                  <ul className="mt-2 grid gap-2 text-sm text-muted-foreground sm:grid-cols-2">
                    {["Me vs Remote speakers", "Echo removed", "Pauses left out", "30-minute crash-safe segments"].map((t) => (
                      <li key={t} className="flex items-center gap-2">
                        <CheckIcon className="size-4 text-lime" aria-hidden /> {t}
                      </li>
                    ))}
                  </ul>
                </div>
                <div className="relative flex items-center justify-center p-6 sm:p-10">
                  <div className="lime-glow absolute inset-10 animate-glow" aria-hidden />
                  <div className="surface relative w-full max-w-md -rotate-2 rounded-2xl bg-card/90 p-5 shadow-2xl transition-transform duration-500 hover:rotate-0">
                    <div className="flex items-center justify-between text-xs text-muted-foreground">
                      <span className="flex items-center gap-2">
                        <span className="size-2 animate-pulse-ring rounded-full bg-lime" /> Recording · Board meeting
                      </span>
                      <span className="font-mono">18:42</span>
                    </div>
                    <Wave className="my-5 justify-center" bars={34} />
                    {[
                      { n: "Me", c: "bg-lime", t: "Shall we take the treasurer's report first?" },
                      { n: "Remote A", c: "bg-emerald-300", t: "Yes. Dues collected are up twelve percent this quarter." },
                    ].map((l) => (
                      <div key={l.n} className="mt-2 flex gap-3 rounded-xl bg-white/[0.03] p-3">
                        <span className={cn("grid size-7 shrink-0 place-items-center rounded-full text-[10px] font-bold text-ink", l.c)}>{l.n[0]}</span>
                        <p className="text-xs leading-5">
                          <span className="font-semibold">{l.n}</span>
                          <br />
                          <span className="text-foreground/75">{l.t}</span>
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              </Spotlight>
            </Reveal>

            <Reveal className="md:col-span-3" delay={80}>
              <Spotlight className="surface flex h-full flex-col gap-4 overflow-hidden rounded-3xl p-8">
                <span className="font-mono text-xs text-muted-foreground">02</span>
                <h3 className="headline text-3xl font-semibold">The minutes write themselves.</h3>
                <p className="leading-7 text-muted-foreground">Summary, highlights, minutes by topic, decisions, open questions and the next meeting, written like an experienced company secretary would.</p>
                <div className="surface mt-auto rounded-2xl bg-card/80 p-5 transition-transform duration-500 hover:-translate-y-1">
                  <p className="flex items-center gap-2 text-xs font-semibold text-lime">
                    <SparklesIcon className="size-3.5" aria-hidden /> Minutes · Just now
                  </p>
                  <p className="mt-3 font-semibold">Quarterly review</p>
                  <p className="mt-1 text-sm text-muted-foreground">The committee approved the new dues structure and agreed next steps.</p>
                  <div className="mt-4 flex flex-wrap gap-2 text-[11px]">
                    {["3 decisions", "4 action points", "2 open questions"].map((c) => (
                      <span key={c} className="rounded-full border border-lime/30 px-2.5 py-1 text-lime">
                        {c}
                      </span>
                    ))}
                  </div>
                </div>
              </Spotlight>
            </Reveal>

            <Reveal className="md:col-span-3" delay={160}>
              <Spotlight className="surface flex h-full flex-col gap-4 overflow-hidden rounded-3xl p-8">
                <span className="font-mono text-xs text-muted-foreground">03</span>
                <h3 className="headline text-3xl font-semibold">Action points, already sorted.</h3>
                <p className="leading-7 text-muted-foreground">Owners and due dates pulled out, with &ldquo;by next Friday&rdquo; turned into a real date. Tick them off as they get done.</p>
                <ul className="surface mt-auto divide-y divide-white/5 rounded-2xl bg-card/80">
                  {[
                    { t: "Circulate the treasurer's report", o: "Funmi", d: "Thu", done: true },
                    { t: "Book the hall for the AGM", o: "Kunle", d: "Fri", done: false },
                    { t: "Send dues reminders", o: "Amaka", d: "Mon", done: false },
                  ].map((a, i) => (
                    <li key={a.t} className="flex items-center gap-3 p-3.5">
                      <span className={cn("grid size-5 place-items-center rounded-md border", a.done ? "border-lime bg-lime text-ink" : "border-white/20")}>
                        {a.done && <CheckIcon className="size-3.5 animate-pop" strokeWidth={3} style={{ animationDelay: `${i * 200}ms` }} aria-hidden />}
                      </span>
                      <span className="flex-1 text-sm">
                        <span className={cn(a.done && "text-muted-foreground line-through")}>{a.t}</span>
                        <span className="block text-xs text-muted-foreground">{a.o}</span>
                      </span>
                      <span className="rounded-full bg-white/5 px-2 py-0.5 text-[11px] text-muted-foreground">{a.d}</span>
                    </li>
                  ))}
                </ul>
              </Spotlight>
            </Reveal>

            {[
              { icon: UserRoundCheckIcon, n: "04", t: "Speakers, named.", d: "The AI suggests who is who. Confirm the names once and the minutes are rewritten with them." },
              { icon: FileDownIcon, n: "05", t: "Word, PDF, email or WhatsApp.", d: "Download the whole record as Word or PDF, email it to up to 10 people, or copy clean text for a WhatsApp group." },
              { icon: WebhookIcon, n: "06", t: "Into your workflows.", d: "A signed webhook sends minutes and action points to n8n, Make or Zapier the moment a meeting is ready." },
            ].map((f, i) => (
              <Reveal key={f.n} className="md:col-span-2" delay={80 * i}>
                <Spotlight className="surface group flex h-full flex-col gap-3 rounded-3xl p-7">
                  <span className="grid size-11 place-items-center rounded-xl bg-lime/10 text-lime ring-1 ring-lime/20 transition-transform duration-300 group-hover:scale-110 group-hover:rotate-6">
                    <f.icon className="size-5" aria-hidden />
                  </span>
                  <span className="mt-2 font-mono text-xs text-muted-foreground">{f.n}</span>
                  <h3 className="text-xl font-semibold tracking-[-0.03em]">{f.t}</h3>
                  <p className="text-sm leading-6 text-muted-foreground">{f.d}</p>
                </Spotlight>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ---------- How it works ---------- */}
      <section id="how-it-works" className="scroll-mt-24 px-4 py-28">
        <div className="mx-auto max-w-6xl space-y-14">
          <SectionTitle
            eyebrow="Three steps, no setup"
            title={
              <>
                From call to clarity
                <br />
                in three simple steps.
              </>
            }
          />
          <div className="relative grid gap-6 md:grid-cols-3">
            <div className="absolute top-[118px] right-[16%] left-[16%] hidden h-px overflow-hidden bg-white/8 md:block" aria-hidden>
              <Reveal className="h-full">
                <div className="h-full origin-left bg-gradient-to-r from-lime/0 via-lime to-lime/0" style={{ animation: "progress 2.4s var(--ease-out-expo) 0.3s both" }} />
              </Reveal>
            </div>
            {[
              {
                n: "01",
                t: "Press record",
                d: "Choose in-person or online in your browser, or upload a phone recording. Pause when you need to.",
                visual: (
                  <span className="relative grid size-20 place-items-center rounded-full bg-lime text-ink shadow-[0_0_50px_-6px_rgb(217_255_71/80%)]">
                    <span className="absolute inset-0 animate-pulse-ring rounded-full" />
                    <MicIcon className="size-8" aria-hidden />
                  </span>
                ),
              },
              {
                n: "02",
                t: "We transcribe and write",
                d: "Speech becomes a speaker-labelled transcript, then an AI secretary writes the minutes and action points.",
                visual: (
                  <div className="flex items-center gap-2">
                    {["A", "B", "C"].map((x, i) => (
                      <span key={x} className={cn("grid size-10 animate-float place-items-center rounded-full text-sm font-bold text-ink", ["bg-emerald-300", "bg-lime", "bg-sky-300"][i])} style={{ animationDelay: `${i * 0.5}s` }}>
                        {x}
                      </span>
                    ))}
                  </div>
                ),
              },
              {
                n: "03",
                t: "Minutes in your inbox",
                d: "Read them on the dashboard, edit if you like, then share as Word, PDF, email or a WhatsApp-ready copy.",
                visual: (
                  <span className="surface flex items-center gap-3 rounded-2xl bg-card/90 px-4 py-3">
                    <span className="grid size-9 place-items-center rounded-full bg-lime text-ink">
                      <CheckIcon className="size-5" strokeWidth={3} aria-hidden />
                    </span>
                    <span className="text-left text-sm">
                      <span className="block font-semibold">Minutes ready</span>
                      <span className="text-xs text-muted-foreground">Sent to your email</span>
                    </span>
                  </span>
                ),
              },
            ].map((s, i) => (
              <Reveal key={s.n} delay={i * 140}>
                <div className="surface grid h-[236px] place-items-center overflow-hidden rounded-3xl">
                  <div className="lime-glow pointer-events-none absolute size-56 opacity-40" aria-hidden />
                  <div className="relative">{s.visual}</div>
                </div>
                <p className="mt-6 font-mono text-xs text-muted-foreground">{s.n}</p>
                <h3 className="mt-2 text-xl font-semibold tracking-[-0.03em]">{s.t}</h3>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">{s.d}</p>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ---------- Built for Nigeria ---------- */}
      <section id="nigeria" className="scroll-mt-24 px-4 py-28">
        <div className="mx-auto max-w-6xl space-y-12">
          <SectionTitle
            eyebrow="Built for how Nigeria meets"
            title={
              <>
                Pidgin in the room.
                <br />
                <span className="text-foreground/50">Proper English in the minutes.</span>
              </>
            }
            sub="Nigerian English, Pidgin and a sprinkle of Yoruba, Igbo or Hausa are understood for meaning, then written up the way a company secretary would."
          />
          <Reveal>
            <PidginDemo />
          </Reveal>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { icon: LanguagesIcon, t: "Meaning, not word-for-word", d: "Minutes in standard British English; the original quote is kept on each action point." },
              { icon: CalendarCheckIcon, t: "Real due dates", d: "“By next Friday” becomes a date, worked out from the meeting date in Lagos time." },
              { icon: FileTextIcon, t: "Your names, spelt right", d: "Add people, places and company names in Settings to guide transcription." },
              { icon: UsersIcon, t: "Boards to bukas", d: "Board meetings, client calls, church and association meetings, SME stand-ups." },
            ].map((c, i) => (
              <Reveal key={c.t} delay={i * 90}>
                <div className="surface h-full rounded-2xl p-6 transition-colors hover:border-lime/25">
                  <c.icon className="size-5 text-lime" aria-hidden />
                  <h3 className="mt-4 font-semibold tracking-[-0.02em]">{c.t}</h3>
                  <p className="mt-2 text-sm leading-6 text-muted-foreground">{c.d}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ---------- Integrations orbit ---------- */}
      <section className="px-4 py-20">
        <Reveal className="mx-auto max-w-6xl">
          <div className="surface relative grid items-center gap-10 overflow-hidden rounded-[2rem] p-8 sm:p-14 md:grid-cols-2">
            <div className="space-y-5">
              <Eyebrow>Fits right in</Eyebrow>
              <h2 className="headline text-4xl font-semibold sm:text-5xl">
                Your minutes,
                <br />
                wherever work happens.
              </h2>
              <p className="leading-7 text-muted-foreground">
                Email them, drop them in a WhatsApp group, file them as Word or PDF, or let a signed webhook push them to n8n,
                Make or Zapier for Notion, Airtable, Sheets or Planner.
              </p>
              <Link href="/login?next=/settings" className="inline-flex items-center gap-2 text-sm font-semibold text-lime hover:underline">
                Set up a webhook <ArrowRightIcon className="size-4" aria-hidden />
              </Link>
            </div>
            <div className="relative mx-auto aspect-square w-full max-w-[380px]" aria-hidden>
              <div className="absolute inset-[6%] rounded-full border border-white/6" />
              <div className="absolute inset-[26%] rounded-full border border-white/6" />
              <div className="lime-glow absolute inset-[22%] animate-glow" />
              <div className="absolute inset-0 grid place-items-center">
                <LogoMark className="size-20 rounded-2xl" />
              </div>
              <div className="absolute inset-[6%] animate-orbit">
                {["Gmail", "n8n", "Make", "Zapier", "Word", "PDF"].map((name, i) => {
                  const angle = (i / 6) * Math.PI * 2;
                  return (
                    <span
                      key={name}
                      className="absolute -translate-x-1/2 -translate-y-1/2"
                      style={{ left: `${50 + 50 * Math.cos(angle)}%`, top: `${50 + 50 * Math.sin(angle)}%` }}
                    >
                      <span className="surface grid h-11 min-w-11 animate-orbit-reverse place-items-center rounded-xl bg-card px-2.5 text-xs font-semibold">{name}</span>
                    </span>
                  );
                })}
              </div>
            </div>
          </div>
        </Reveal>
      </section>

      {/* ---------- Privacy ---------- */}
      <section id="privacy" className="scroll-mt-24 px-4 py-28">
        <div className="mx-auto max-w-6xl space-y-12">
          <SectionTitle center eyebrow="Private by design" title="Your meetings stay yours." sub="Recording is in your hands, and so is what happens to it afterwards." />
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[
              { icon: LockIcon, t: "Private by default", d: "Every meeting belongs to your account only. Others can't see it, even with the link." },
              { icon: Trash2Icon, t: "Audio deletes itself", d: "Choose 3, 7 or 30 days. Delete any meeting at any time and everything goes." },
              { icon: MonitorIcon, t: "No bot in your call", d: "Nothing joins the meeting. You tell people you're recording, as the law in your setting requires." },
              { icon: ShieldCheckIcon, t: "Pro never trains", d: "Pro mode uses providers that don't train on your data. Free mode tells you plainly what Google's free tier may do." },
              { icon: ClockIcon, t: "Survives a crash", d: "Recordings are saved in your browser as you go, then uploaded. A closed tab loses seconds, not the meeting." },
              { icon: CopyIcon, t: "Clean exports", d: "Plain text for chats, proper Word and PDF for files. Nothing locked in." },
            ].map((c, i) => (
              <Reveal key={c.t} delay={(i % 3) * 90}>
                <Spotlight className="surface h-full rounded-2xl p-6">
                  <c.icon className="size-5 text-lime" aria-hidden />
                  <h3 className="mt-4 font-semibold tracking-[-0.02em]">{c.t}</h3>
                  <p className="mt-2 text-sm leading-6 text-muted-foreground">{c.d}</p>
                </Spotlight>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ---------- Modes ---------- */}
      <section className="px-4 py-20">
        <div className="mx-auto max-w-5xl space-y-12">
          <SectionTitle center eyebrow="Two ways to process" title="Start free. Go Pro when it matters." />
          <div className="grid gap-4 md:grid-cols-2">
            <Reveal>
              <div className="surface flex h-full flex-col rounded-3xl p-8">
                <p className="text-xs font-semibold tracking-[0.16em] text-muted-foreground">FREE MODE</p>
                <p className="mt-4 text-5xl font-semibold tracking-[-0.04em]">₦0</p>
                <p className="mt-1 text-sm text-muted-foreground">Within the providers&apos; free limits</p>
                <p className="mt-5 text-sm leading-6 text-muted-foreground">For your own meetings. Google Gemini does the work, with Groq as a backup.</p>
                <ul className="mt-6 space-y-3 text-sm">
                  {["Live recording and uploads", "Minutes, highlights and action points", "Word, PDF, email and WhatsApp copy", "Speaker names and editing"].map((t) => (
                    <li key={t} className="flex gap-2">
                      <CheckIcon className="size-4 shrink-0 text-lime" aria-hidden /> {t}
                    </li>
                  ))}
                </ul>
                <Link href="/login?next=/record" className="mt-8 inline-flex h-11 items-center justify-center rounded-full border border-white/12 text-sm font-semibold transition-colors hover:bg-white/5">
                  Start free
                </Link>
              </div>
            </Reveal>
            <Reveal delay={120}>
              <div className="relative flex h-full flex-col overflow-hidden rounded-3xl border border-lime/40 bg-gradient-to-b from-lime/[0.07] to-transparent p-8">
                <div className="lime-glow pointer-events-none absolute -top-24 left-1/2 size-72 -translate-x-1/2 animate-glow" aria-hidden />
                <p className="relative flex items-center gap-2 text-xs font-semibold tracking-[0.16em] text-lime">
                  PRO MODE <span className="rounded-full bg-lime px-2 py-0.5 text-[10px] text-ink">COMING SOON</span>
                </p>
                <p className="relative mt-4 text-5xl font-semibold tracking-[-0.04em]">Pay as you go</p>
                <p className="relative mt-1 text-sm text-muted-foreground">Per hour of meeting</p>
                <p className="relative mt-5 text-sm leading-6 text-muted-foreground">For client and confidential meetings. AssemblyAI and Claude, with no training on your data.</p>
                <ul className="relative mt-6 space-y-3 text-sm">
                  {["Best transcription accuracy", "Reliable speaker labels online", "Reprocess any Free meeting in Pro", "Everything in Free"].map((t) => (
                    <li key={t} className="flex gap-2">
                      <CheckIcon className="size-4 shrink-0 text-lime" aria-hidden /> {t}
                    </li>
                  ))}
                </ul>
                <span className="relative mt-8 inline-flex h-11 items-center justify-center rounded-full bg-white/5 text-sm font-semibold text-muted-foreground">Coming soon</span>
              </div>
            </Reveal>
          </div>
        </div>
      </section>

      {/* ---------- FAQ ---------- */}
      <section id="faq" className="scroll-mt-24 px-4 py-28">
        <div className="mx-auto grid max-w-6xl gap-12 lg:grid-cols-[1fr_1.4fr]">
          <SectionTitle eyebrow="Questions" title="Good questions, plain answers." />
          <Reveal className="divide-y divide-white/6 border-y border-white/6">
            {FAQ.map((f) => (
              <details key={f.q} className="group py-5 [&_summary::-webkit-details-marker]:hidden">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-base font-medium">
                  {f.q}
                  <span className="grid size-7 shrink-0 place-items-center rounded-full border border-white/12 text-lime transition-transform duration-300 group-open:rotate-45" aria-hidden>
                    +
                  </span>
                </summary>
                <p className="mt-3 text-sm leading-7 text-muted-foreground">{f.a}</p>
              </details>
            ))}
          </Reveal>
        </div>
      </section>

      {/* ---------- Final CTA ---------- */}
      <section className="px-4 pb-24">
        <Reveal className="mx-auto max-w-6xl">
          <div className="surface relative overflow-hidden rounded-[2rem] px-6 py-20 text-center sm:py-28">
            <div className="lime-glow pointer-events-none absolute -bottom-40 left-1/2 size-[560px] -translate-x-1/2 animate-glow" aria-hidden />
            <div className="pointer-events-none absolute top-10 left-[12%] size-2 animate-drift rounded-full bg-lime/60" aria-hidden />
            <div className="pointer-events-none absolute top-24 right-[18%] size-1.5 animate-drift rounded-full bg-lime/50" style={{ animationDelay: "3s" }} aria-hidden />
            <div className="pointer-events-none absolute bottom-24 left-[30%] size-1 animate-drift rounded-full bg-lime/70" style={{ animationDelay: "6s" }} aria-hidden />
            <LogoMark className="relative mx-auto size-11 animate-float" />
            <h2 className="headline relative mt-8 text-4xl font-semibold sm:text-6xl">
              Give every meeting
              <br />a better ending.
            </h2>
            <p className="relative mx-auto mt-5 max-w-lg text-muted-foreground">Record your next meeting and get the minutes in, well, about a minute.</p>
            <Link href="/login?next=/record" className="btn-lime relative mt-9 inline-flex h-12 items-center gap-2 rounded-full px-8 text-sm font-semibold">
              <MicIcon className="size-4" aria-hidden /> Start recording, it&apos;s free
            </Link>
            <p className="relative mt-4 text-xs text-muted-foreground">No card · No bot · Works in your browser</p>
          </div>
        </Reveal>
      </section>

      {/* ---------- Footer ---------- */}
      <footer className="border-t border-white/5 px-4 py-14">
        <div className="mx-auto grid max-w-6xl gap-10 sm:grid-cols-2 lg:grid-cols-[1.5fr_1fr_1fr_1fr]">
          <div className="space-y-3">
            <Logo />
            <p className="text-sm leading-6 text-muted-foreground">
              Meetings remembered.
              <br />
              Momentum preserved.
            </p>
          </div>
          {[
            { h: "Product", l: [["How it works", "#how-it-works"], ["Features", "#features"], ["Built for Nigeria", "#nigeria"]] },
            { h: "Use it", l: [["Record", "/login?next=/record"], ["Upload", "/login?next=/upload"], ["Sign in", "/login"]] },
            { h: "Trust", l: [["Privacy", "/privacy"], ["FAQ", "#faq"]] },
          ].map((c) => (
            <div key={c.h} className="space-y-3 text-sm">
              <p className="font-semibold">{c.h}</p>
              {c.l.map(([label, href]) => (
                <a key={label} href={href} className="block text-muted-foreground transition-colors hover:text-foreground">
                  {label}
                </a>
              ))}
            </div>
          ))}
        </div>
        <p className="mx-auto mt-12 max-w-6xl border-t border-white/5 pt-6 text-xs text-muted-foreground">© {2026} A Minute. Made in Lagos.</p>
      </footer>
    </div>
  );
}
