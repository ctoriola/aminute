"use client";

import { MicIcon, MonitorIcon, UploadIcon } from "lucide-react";
import Link from "next/link";
import { ModeBadge, StatusBadge } from "@/components/meetings/StatusBadge";
import { useMeetings } from "@/lib/data/meetings";

const MODE_ICON = { online: MonitorIcon, in_person: MicIcon, upload: UploadIcon };

function formatDuration(seconds: number | null): string {
  if (!seconds) return "";
  const m = Math.round(seconds / 60);
  return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60} min`;
}

export function MeetingsList() {
  const { data, loading, error } = useMeetings();
  if (error) return <p className="text-sm text-destructive">Could not load your meetings. Refresh to try again.</p>;
  if (loading) return <p className="text-sm text-muted-foreground">Loading…</p>;
  if (!data.length) {
    return (
      <p className="text-sm text-muted-foreground">
        No meetings yet. Record one with the Chrome extension, or{" "}
        <Link href="/upload" className="underline underline-offset-4">
          upload a recording
        </Link>
        .
      </p>
    );
  }
  return (
    <ul className="divide-y rounded-lg border">
      {data.map((m) => {
        const Icon = MODE_ICON[m.mode];
        const when = (m.startedAt ?? m.createdAt).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
        return (
          <li key={m.id}>
            <Link href={`/meetings/${m.id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-muted/50">
              <Icon className="size-4 shrink-0 text-muted-foreground" aria-hidden />
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">{m.title || "Untitled meeting"}</p>
                <p className="text-sm text-muted-foreground">
                  {when}
                  {m.durationSeconds ? ` · ${formatDuration(m.durationSeconds)}` : ""}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <ModeBadge mode={m.pipelineMode} />
                <StatusBadge status={m.status} />
              </div>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
