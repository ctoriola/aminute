"use client";

import { ChevronRightIcon, MicIcon, MonitorIcon, UploadIcon } from "lucide-react";
import Link from "next/link";
import { ModeBadge, StatusBadge } from "@/components/meetings/StatusBadge";
import { useMeetings } from "@/lib/data/meetings";
import { cn } from "@/lib/utils";

const MODE_ICON = { online: MonitorIcon, in_person: MicIcon, upload: UploadIcon };
const MODE_LABEL = { online: "Online", in_person: "In person", upload: "Upload" };

function formatDuration(seconds: number | null): string {
  if (!seconds) return "";
  const m = Math.max(1, Math.round(seconds / 60));
  return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60} min`;
}

export function MeetingsList() {
  const { data, loading, error } = useMeetings();
  if (error) return <p className="text-sm text-destructive">Could not load your meetings. Refresh to try again.</p>;
  if (loading) {
    return (
      <ul className="space-y-2" aria-busy>
        {[0, 1, 2].map((i) => (
          <li key={i} className="surface h-[72px] animate-pulse rounded-2xl" />
        ))}
      </ul>
    );
  }
  if (!data.length) {
    return (
      <div className="surface relative overflow-hidden rounded-3xl px-6 py-16 text-center">
        <div className="lime-glow pointer-events-none absolute -bottom-32 left-1/2 size-96 -translate-x-1/2 animate-glow" aria-hidden />
        <span className="relative mx-auto grid size-16 place-items-center rounded-2xl bg-lime text-ink shadow-[0_0_40px_-6px_rgb(217_255_71/70%)]">
          <span className="absolute inset-0 animate-pulse-ring rounded-2xl" />
          <MicIcon className="size-7" aria-hidden />
        </span>
        <h2 className="relative mt-6 text-2xl font-semibold tracking-[-0.03em]">No meetings yet</h2>
        <p className="relative mx-auto mt-2 max-w-sm text-sm text-muted-foreground">
          Record your next meeting here in the browser, or upload a recording you already have.
        </p>
        <div className="relative mt-6 flex flex-wrap justify-center gap-2">
          <Link href="/record" className="btn-lime inline-flex h-10 items-center gap-2 rounded-full px-5 text-sm font-semibold">
            <MicIcon className="size-4" aria-hidden /> Record a meeting
          </Link>
          <Link href="/upload" className="inline-flex h-10 items-center gap-2 rounded-full border border-white/12 px-5 text-sm font-medium hover:bg-white/5">
            <UploadIcon className="size-4" aria-hidden /> Upload
          </Link>
        </div>
      </div>
    );
  }
  return (
    <ul className="space-y-2">
      {data.map((m, i) => {
        const Icon = MODE_ICON[m.mode];
        const when = (m.startedAt ?? m.createdAt).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric" });
        const busy = ["uploaded", "transcribing", "summarizing"].includes(m.status);
        return (
          <li key={m.id} className="animate-rise" style={{ animationDelay: `${Math.min(i, 8) * 50}ms` }}>
            <Link
              href={`/meetings/${m.id}`}
              className="surface group flex items-center gap-4 rounded-2xl px-4 py-3.5 transition-all duration-200 hover:-translate-y-0.5 hover:border-lime/25 hover:bg-white/[0.04]"
            >
              <span className={cn("grid size-10 shrink-0 place-items-center rounded-xl ring-1", busy ? "bg-lime/10 text-lime ring-lime/25" : "bg-white/5 text-muted-foreground ring-white/8")}>
                <Icon className={cn("size-4.5", busy && "animate-pulse")} aria-hidden />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium tracking-[-0.01em]">{m.title || "Untitled meeting"}</p>
                <p className="text-sm text-muted-foreground">
                  {when}
                  {m.durationSeconds ? ` · ${formatDuration(m.durationSeconds)}` : ""} · {MODE_LABEL[m.mode]}
                </p>
              </div>
              <div className="hidden shrink-0 items-center gap-2 sm:flex">
                <ModeBadge mode={m.pipelineMode} />
                <StatusBadge status={m.status} />
              </div>
              <span className="sm:hidden">
                <StatusBadge status={m.status} />
              </span>
              <ChevronRightIcon className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" aria-hidden />
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
