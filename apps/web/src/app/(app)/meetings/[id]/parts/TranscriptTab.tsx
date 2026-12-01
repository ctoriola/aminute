"use client";

import type { TranscriptDoc } from "@aminute/shared";
import { useDeferredValue, useState } from "react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

function clock(ms: number) {
  const s = Math.floor(ms / 1000);
  return [Math.floor(s / 3600), Math.floor((s % 3600) / 60), s % 60].map((n) => String(n).padStart(2, "0")).join(":");
}

/** Me, Remote and Speaker labels in different colours (P4.7). */
function labelColour(label: string) {
  if (label === "Me") return "text-blue-700 dark:text-blue-400";
  if (label.startsWith("Remote")) return "text-emerald-700 dark:text-emerald-400";
  return "text-amber-700 dark:text-amber-400";
}

function Highlighted({ text, query }: { text: string; query: string }) {
  if (!query) return <>{text}</>;
  const parts = text.split(new RegExp(`(${query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")})`, "gi"));
  return (
    <>
      {parts.map((p, i) =>
        p.toLowerCase() === query.toLowerCase() ? (
          <mark key={i} className="rounded bg-yellow-200 px-0.5 dark:bg-yellow-700/60">
            {p}
          </mark>
        ) : (
          p
        ),
      )}
    </>
  );
}

export function TranscriptTab({ transcript }: { transcript: TranscriptDoc }) {
  const [search, setSearch] = useState("");
  const query = useDeferredValue(search.trim());
  const matches = query ? transcript.utterances.filter((u) => u.text.toLowerCase().includes(query.toLowerCase())).length : 0;
  const name = (label: string) => transcript.speakerMap[label] || label;

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-3">
        <Input type="search" aria-label="Search the transcript" placeholder="Search the transcript" value={search} onChange={(e) => setSearch(e.target.value)} className="max-w-xs" />
        {query && <span className="text-sm text-muted-foreground">{matches} {matches === 1 ? "line" : "lines"}</span>}
      </div>
      {transcript.utterances.length === 0 ? (
        <p className="text-sm text-muted-foreground">The transcript is empty.</p>
      ) : (
        <ol className="space-y-2 text-sm leading-6">
          {transcript.utterances.map((u, i) => (
            <li key={i} className="flex gap-3">
              <span className="w-16 shrink-0 font-mono text-xs leading-6 text-muted-foreground tabular-nums">{clock(u.startMs)}</span>
              <p className="min-w-0">
                <span className={cn("font-medium", labelColour(u.speaker))}>{name(u.speaker)}:</span> <Highlighted text={u.text} query={query} />
              </p>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
