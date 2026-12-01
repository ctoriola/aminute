"use client";

import { ArrowRightIcon } from "lucide-react";
import { useEffect, useState } from "react";
import { useReducedMotion } from "./HeroMock";

const EXAMPLES = [
  {
    said: "No wahala ma, I go send am by Friday.",
    who: "Emeka · Speaker B",
    wrote: "Emeka to send the price comparison by Friday 4 December 2026.",
    kind: "Action point",
  },
  {
    said: "Make we use Opay as main from today. Moniepoint na backup.",
    who: "Adaeze · Me",
    wrote: "It was agreed that the Opay terminal is the main point of sale; Moniepoint is a backup only.",
    kind: "Decision",
  },
  {
    said: "Abeg, who go handle the delivery for December? We never decide am.",
    who: "Tunde · Remote A",
    wrote: "Who will handle December deliveries remains open, for the next meeting.",
    kind: "Open question",
  },
];

/** Spoken Pidgin on the left becomes formal minutes on the right, cycling. */
export function PidginDemo() {
  const reduced = useReducedMotion();
  const [i, setI] = useState(0);
  useEffect(() => {
    if (reduced) return;
    const t = setInterval(() => setI((v) => (v + 1) % EXAMPLES.length), 4800);
    return () => clearInterval(t);
  }, [reduced]);
  const ex = EXAMPLES[i]!;
  return (
    <div className="surface relative overflow-hidden rounded-3xl p-5 sm:p-8">
      <div className="lime-glow pointer-events-none absolute -right-20 -bottom-24 size-80 animate-glow" aria-hidden />
      <div className="relative grid items-center gap-4 md:grid-cols-[1fr_auto_1fr]">
        <div key={`said-${i}`} className="animate-rise rounded-2xl border border-white/8 bg-black/30 p-5">
          <p className="text-[10px] font-semibold tracking-[0.16em] text-muted-foreground">WHAT WAS SAID</p>
          <p className="mt-3 text-lg leading-7 font-medium tracking-[-0.02em] italic">“{ex.said}”</p>
          <p className="mt-3 text-xs text-muted-foreground">{ex.who}</p>
        </div>
        <div className="mx-auto grid size-11 place-items-center rounded-full bg-lime text-ink shadow-[0_0_30px_-4px_rgb(217_255_71/70%)] md:rotate-0 rotate-90">
          <ArrowRightIcon className="size-5" aria-hidden />
        </div>
        <div key={`wrote-${i}`} className="animate-rise rounded-2xl border border-lime/25 bg-lime/[0.06] p-5" style={{ animationDelay: "180ms" }}>
          <p className="text-[10px] font-semibold tracking-[0.16em] text-lime">WHAT THE MINUTES SAY · {ex.kind.toUpperCase()}</p>
          <p className="mt-3 text-lg leading-7 font-medium tracking-[-0.02em]">{ex.wrote}</p>
          <p className="mt-3 text-xs text-muted-foreground">Standard British English. The original stays in the quote.</p>
        </div>
      </div>
      <div className="relative mt-6 flex justify-center gap-2" role="tablist" aria-label="Examples">
        {EXAMPLES.map((e, j) => (
          <button
            key={e.kind}
            role="tab"
            aria-selected={i === j}
            aria-label={e.kind}
            onClick={() => setI(j)}
            className={`h-1.5 rounded-full transition-all ${i === j ? "w-8 bg-lime" : "w-3 bg-white/20 hover:bg-white/40"}`}
          />
        ))}
      </div>
    </div>
  );
}
