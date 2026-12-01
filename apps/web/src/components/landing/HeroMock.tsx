"use client";

import { CheckIcon, HomeIcon, ListIcon, MicIcon, ZapIcon } from "lucide-react";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { cn } from "@/lib/utils";

const LINES = [
  { who: "Adaeze", tag: "Me", colour: "bg-lime text-ink", text: "Good morning. Let's settle December stock and the POS issue." },
  { who: "Tunde", tag: "Remote A", colour: "bg-emerald-300 text-ink", text: "Transfers on the Moniepoint machine dey delay. Customers dey vex." },
  { who: "Ngozi", tag: "Remote B", colour: "bg-sky-300 text-ink", text: "Make we use Opay as main. I go call Moniepoint tomorrow." },
  { who: "Adaeze", tag: "Me", colour: "bg-lime text-ink", text: "Agreed. Emeka sends the price comparison by Friday." },
];

const ACTIONS = [
  { task: "Call Moniepoint about delayed transfers", owner: "Ngozi", due: "Tomorrow", after: 2 },
  { task: "Send the rice price comparison", owner: "Emeka", due: "Fri 4 Dec", after: 3 },
  { task: "Confirm December stock quantity", owner: "Adaeze", due: "Mon 7 Dec", after: 4 },
];

function subscribeMotion(cb: () => void) {
  const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
}
export function useReducedMotion() {
  return useSyncExternalStore(subscribeMotion, () => window.matchMedia("(prefers-reduced-motion: reduce)").matches, () => false);
}

/** Lines type themselves in a loop; action points tick as the conversation reaches them. */
function useTyping(reduced: boolean) {
  const [line, setLine] = useState(0);
  const [chars, setChars] = useState(0);
  useEffect(() => {
    if (reduced) return;
    const current = LINES[line];
    const t = setTimeout(
      () => {
        if (!current) {
          setLine(0);
          setChars(0);
        } else if (chars < current.text.length) {
          setChars((c) => c + 1);
        } else {
          setLine((l) => l + 1);
          setChars(0);
        }
      },
      !current ? 2600 : chars < current.text.length ? 28 : 900,
    );
    return () => clearTimeout(t);
  }, [line, chars, reduced]);
  return reduced ? { line: LINES.length, chars: 0 } : { line, chars };
}

function Wave({ bars = 28, className }: { bars?: number; className?: string }) {
  return (
    <div className={cn("flex h-7 items-center gap-[3px]", className)} aria-hidden>
      {Array.from({ length: bars }, (_, i) => (
        <span
          key={i}
          className="w-[3px] animate-wave rounded-full bg-lime/80"
          style={{ height: `${30 + ((i * 37) % 70)}%`, animationDelay: `${(i % 7) * 0.11}s`, animationDuration: `${0.9 + (i % 5) * 0.12}s` }}
        />
      ))}
    </div>
  );
}

function Clock({ reduced }: { reduced: boolean }) {
  const [s, setS] = useState(24 * 60 + 18);
  useEffect(() => {
    if (reduced) return;
    const t = setInterval(() => setS((v) => v + 1), 1000);
    return () => clearInterval(t);
  }, [reduced]);
  return <span className="font-mono text-xs tabular-nums text-muted-foreground">{`${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`}</span>;
}

export function HeroMock() {
  const reduced = useReducedMotion();
  const { line, chars } = useTyping(reduced);
  const frame = useRef<HTMLDivElement>(null);

  // Gentle 3D tilt towards the cursor (purely decorative).
  const onMove = (e: React.PointerEvent) => {
    if (reduced || !frame.current) return;
    const r = frame.current.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5;
    const y = (e.clientY - r.top) / r.height - 0.5;
    frame.current.style.transform = `perspective(1400px) rotateX(${(-y * 5).toFixed(2)}deg) rotateY(${(x * 7).toFixed(2)}deg)`;
  };
  const onLeave = () => {
    if (frame.current) frame.current.style.transform = "perspective(1400px) rotateX(6deg)";
  };

  const shown = LINES.slice(0, Math.min(line + 1, LINES.length));

  return (
    <div onPointerMove={onMove} onPointerLeave={onLeave} className="relative">
      <div
        ref={frame}
        className="surface relative overflow-hidden rounded-2xl bg-card/90 shadow-[0_40px_120px_-30px_rgb(0_0_0/80%),0_0_80px_-20px_rgb(217_255_71/18%)] backdrop-blur transition-transform duration-300 ease-out"
        style={{ transform: "perspective(1400px) rotateX(6deg)" }}
      >
        <div className="grid min-h-[300px] grid-cols-1 md:min-h-[420px] md:grid-cols-[170px_1fr_270px]">
          {/* Sidebar */}
          <aside className="hidden flex-col gap-1 border-r border-white/5 p-4 md:flex">
            <span className="mb-4 grid size-8 place-items-center rounded-[10px] bg-lime text-ink">
              <ZapIcon className="size-4 fill-current" aria-hidden />
            </span>
            {[
              { icon: HomeIcon, label: "Home" },
              { icon: ListIcon, label: "Meetings", active: true },
              { icon: MicIcon, label: "Record" },
            ].map((n) => (
              <span key={n.label} className={cn("flex items-center gap-2 rounded-lg px-2.5 py-2 text-xs", n.active ? "bg-white/6 text-foreground" : "text-muted-foreground")}>
                <n.icon className="size-3.5" aria-hidden /> {n.label}
              </span>
            ))}
            <span className="mt-auto flex items-center gap-2 text-xs text-muted-foreground">
              <span className="grid size-6 place-items-center rounded-full bg-white/10 text-[10px]">AO</span> Adaeze O.
            </span>
          </aside>

          {/* Transcript */}
          <section className="flex min-w-0 flex-col p-5">
            <p className="text-[10px] font-semibold tracking-[0.14em] text-muted-foreground">TODAY, 10:30 AM · GOOGLE MEET</p>
            <div className="mt-1 flex flex-wrap items-center gap-3">
              <h3 className="text-lg font-semibold tracking-[-0.03em]">Weekly sales meeting</h3>
              <span className="flex items-center gap-1.5 rounded-full border border-lime/30 bg-lime/10 px-2 py-0.5 text-[10px] font-semibold text-lime">
                <span className="size-1.5 animate-pulse-ring rounded-full bg-lime" /> Live
              </span>
            </div>
            <div className="mt-3 flex items-center gap-3">
              <div className="flex -space-x-2">
                {["AO", "TB", "NE"].map((a, i) => (
                  <span key={a} className={cn("grid size-7 place-items-center rounded-full border-2 border-card text-[10px] font-semibold text-ink", ["bg-lime", "bg-emerald-300", "bg-sky-300"][i])}>
                    {a}
                  </span>
                ))}
              </div>
              <span className="text-xs text-muted-foreground">3 people</span>
              <Wave className="ml-auto hidden sm:flex" bars={22} />
              <Clock reduced={reduced} />
            </div>
            <div className="mt-4 flex gap-4 border-b border-white/5 text-xs">
              <span className="border-b-2 border-lime pb-2 font-medium">Transcript</span>
              <span className="pb-2 text-muted-foreground">Minutes</span>
            </div>
            <ol className="mt-3 space-y-2" aria-label="Example transcript">
              {shown.map((l, i) => {
                const typing = !reduced && i === line;
                return (
                  <li key={i} className={cn("flex gap-3 rounded-xl p-2.5 transition-colors", typing && "bg-white/4 ring-1 ring-lime/25")}>
                    <span className={cn("grid size-6 shrink-0 place-items-center rounded-full text-[10px] font-bold", l.colour)}>{l.who[0]}</span>
                    <p className="min-w-0 text-xs leading-5">
                      <span className="font-semibold">{l.who}</span> <span className="text-muted-foreground">· {l.tag}</span>
                      <br />
                      <span className="text-foreground/80">{typing ? l.text.slice(0, chars) : l.text}</span>
                      {typing && <span className="ml-0.5 inline-block h-3 w-[2px] translate-y-0.5 animate-caret bg-lime" />}
                    </p>
                  </li>
                );
              })}
            </ol>
          </section>

          {/* Minutes */}
          <section className="hidden flex-col gap-3 border-l border-white/5 p-4 md:flex">
            <p className="flex items-center gap-1.5 text-xs font-semibold">
              <ZapIcon className="size-3.5 fill-lime text-lime" aria-hidden /> Minutes, writing…
            </p>
            <div className="surface rounded-xl p-3">
              <p className="text-[9px] font-semibold tracking-[0.14em] text-muted-foreground">SUMMARY</p>
              <p className="mt-1 text-xs leading-5 text-foreground/85">Opay becomes the main POS. Stock to be bought before 15 December.</p>
            </div>
            <div className="surface rounded-xl p-3">
              <p className="text-[9px] font-semibold tracking-[0.14em] text-muted-foreground">ACTION POINTS</p>
              <ul className="mt-2 space-y-2">
                {ACTIONS.map((a) => {
                  const done = line >= a.after;
                  return (
                    <li key={a.task} className="flex gap-2">
                      <span className={cn("mt-0.5 grid size-4 shrink-0 place-items-center rounded border transition-colors", done ? "border-lime bg-lime text-ink" : "border-white/20")}>
                        {done && <CheckIcon className="size-3 animate-pop" strokeWidth={3} aria-hidden />}
                      </span>
                      <span className="min-w-0 text-[11px] leading-4">
                        <span className={cn(done ? "text-foreground" : "text-muted-foreground")}>{a.task}</span>
                        <span className="block text-[10px] text-muted-foreground">
                          {a.owner} · {a.due}
                        </span>
                      </span>
                    </li>
                  );
                })}
              </ul>
            </div>
            <span className="mt-auto flex items-center justify-between rounded-lg bg-lime px-3 py-2 text-xs font-semibold text-ink">
              Download Word <span aria-hidden>↓</span>
            </span>
          </section>
        </div>
      </div>
    </div>
  );
}

export { Wave };
