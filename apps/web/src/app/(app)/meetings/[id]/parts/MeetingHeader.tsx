"use client";

import { MoreHorizontalIcon, PencilIcon } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { ModeBadge, StatusBadge } from "@/components/meetings/StatusBadge";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { api, friendlyError } from "@/lib/api/client";
import type { Meeting } from "@/lib/data/meetings";
import { ConfirmDialog, EmailDialog } from "./dialogs";

const PLATFORM: Record<string, string> = { google_meet: "Google Meet", zoom: "Zoom", teams: "Microsoft Teams", webex: "Webex", other: "Online" };
const MODE: Record<string, string> = { online: "Online meeting", in_person: "In person", upload: "Uploaded recording" };

function duration(seconds: number | null) {
  if (!seconds) return null;
  const m = Math.round(seconds / 60);
  return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60} min`;
}

export function MeetingHeader({ meeting }: { meeting: Meeting }) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(meeting.title ?? "");
  const [dialog, setDialog] = useState<"email" | "regenerate" | "delete" | null>(null);
  const ready = meeting.status === "ready";

  const saveTitle = async () => {
    const next = title.trim();
    setEditing(false);
    if (!next || next === meeting.title) return setTitle(meeting.title ?? "");
    try {
      await api(`/api/meetings/${meeting.id}`, { method: "PATCH", body: { title: next } });
    } catch (err) {
      toast.error(friendlyError(err));
      setTitle(meeting.title ?? "");
    }
  };

  const when = (meeting.startedAt ?? meeting.createdAt).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  const meta = [when, duration(meeting.durationSeconds), meeting.platform ? PLATFORM[meeting.platform] : MODE[meeting.mode]].filter(Boolean);

  return (
    <header className="space-y-2">
      <Link href="/meetings" className="text-sm text-muted-foreground underline-offset-4 hover:underline">
        ← Meetings
      </Link>
      <div className="flex items-start gap-2">
        {editing ? (
          <Input
            autoFocus
            aria-label="Meeting title"
            value={title}
            maxLength={200}
            onChange={(e) => setTitle(e.target.value)}
            onBlur={saveTitle}
            onKeyDown={(e) => {
              if (e.key === "Enter") void saveTitle();
              if (e.key === "Escape") {
                setTitle(meeting.title ?? "");
                setEditing(false);
              }
            }}
            className="h-10 text-xl font-semibold"
          />
        ) : (
          <h1 className="min-w-0 flex-1 text-2xl font-semibold tracking-tight">
            {meeting.title || "Untitled meeting"}
            <Button variant="ghost" size="icon-sm" className="ml-1 align-middle" aria-label="Rename meeting" onClick={() => setEditing(true)}>
              <PencilIcon />
            </Button>
          </h1>
        )}
        <DropdownMenu>
          <DropdownMenuTrigger render={<Button variant="outline" size="icon" aria-label="Meeting actions" />}>
            <MoreHorizontalIcon />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem disabled={!ready} render={<a href={`/api/meetings/${meeting.id}/docx`} download />}>
              Download Word
            </DropdownMenuItem>
            <DropdownMenuItem disabled={!ready} render={<a href={`/api/meetings/${meeting.id}/pdf`} download />}>
              Download PDF
            </DropdownMenuItem>
            <DropdownMenuItem disabled={!ready} onClick={() => setDialog("email")}>
              Email minutes…
            </DropdownMenuItem>
            <DropdownMenuItem disabled={!ready} onClick={() => setDialog("regenerate")}>
              Regenerate minutes…
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem variant="destructive" onClick={() => setDialog("delete")}>
              Delete meeting…
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
        <span>{meta.join(" · ")}</span>
        <ModeBadge mode={meeting.pipelineMode} />
        <StatusBadge status={meeting.status} />
        {ready && (
          <a href={`/api/meetings/${meeting.id}/docx`} className={buttonVariants({ variant: "outline", size: "sm", className: "sm:ml-auto" })} download>
            Download Word
          </a>
        )}
      </div>

      <EmailDialog meetingId={meeting.id} open={dialog === "email"} onOpenChange={(o) => setDialog(o ? "email" : null)} />
      <ConfirmDialog
        open={dialog === "regenerate"}
        onOpenChange={(o) => setDialog(o ? "regenerate" : null)}
        title="Regenerate the minutes?"
        description="The AI writes the minutes again from the transcript, using the speaker names you've confirmed. Your edits to the minutes and action points will be replaced."
        confirmLabel="Regenerate"
        onConfirm={async () => {
          try {
            await api(`/api/meetings/${meeting.id}/regenerate`, { body: {} });
            toast.success("Writing the minutes again…");
          } catch (err) {
            toast.error(friendlyError(err));
          }
        }}
      />
      <ConfirmDialog
        open={dialog === "delete"}
        onOpenChange={(o) => setDialog(o ? "delete" : null)}
        title="Delete this meeting?"
        description="The recording, transcript, minutes and action points are deleted for good. This can't be undone."
        confirmLabel="Delete"
        destructive
        onConfirm={async () => {
          try {
            await api(`/api/meetings/${meeting.id}`, { method: "DELETE" });
            toast.success("Meeting deleted");
            router.replace("/meetings");
          } catch (err) {
            toast.error(friendlyError(err));
          }
        }}
      />
    </header>
  );
}
