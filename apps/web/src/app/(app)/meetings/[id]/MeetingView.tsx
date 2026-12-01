"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { IN_PROGRESS_STATUSES, ModeBadge, StatusBadge, meetingErrorMessage } from "@/components/meetings/StatusBadge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { api, friendlyError } from "@/lib/api/client";
import { useActionItems, useMeeting, useMeetingOutput } from "@/lib/data/meetings";

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-2 text-sm leading-6">{children}</CardContent>
    </Card>
  );
}

/** Basic meeting page: live status, then the minutes. Phase 4 adds tabs, editing and exports. */
export function MeetingView({ id }: { id: string }) {
  const { data: meeting, loading, error } = useMeeting(id);
  const ready = meeting?.status === "ready";
  const { data: outputDoc } = useMeetingOutput(id, ready);
  const { data: items } = useActionItems(id, ready);
  const [retrying, setRetrying] = useState(false);
  const inProgress = meeting ? IN_PROGRESS_STATUSES.includes(meeting.status) : false;

  // Fallback that keeps the pipeline moving while this page is open (spec 3, step 10).
  useEffect(() => {
    if (!inProgress) return;
    const sync = () => api(`/api/meetings/${id}/sync`, { body: {} }).catch(() => {});
    sync();
    const t = setInterval(sync, 60_000);
    return () => clearInterval(t);
  }, [id, inProgress]);

  if (loading) return <p className="text-sm text-muted-foreground">Loading…</p>;
  if (error || !meeting) {
    return (
      <p className="text-sm text-muted-foreground">
        Meeting not found. <Link href="/meetings" className="underline underline-offset-4">Back to meetings</Link>
      </p>
    );
  }

  const retry = async () => {
    setRetrying(true);
    try {
      await api(`/api/meetings/${id}/retry`, { body: {} });
    } catch (err) {
      toast.error(friendlyError(err));
    } finally {
      setRetrying(false);
    }
  };

  const output = outputDoc ? (outputDoc.editedOutput ?? outputDoc.output) : null;
  const when = (meeting.startedAt ?? meeting.createdAt).toLocaleDateString("en-GB", {
    weekday: "long", day: "numeric", month: "long", year: "numeric",
  });

  return (
    <article className="space-y-4">
      <header className="space-y-2">
        <Link href="/meetings" className="text-sm text-muted-foreground underline-offset-4 hover:underline">
          ← Meetings
        </Link>
        <h1 className="text-2xl font-semibold tracking-tight">{meeting.title || "Untitled meeting"}</h1>
        <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
          <span>{when}</span>
          <ModeBadge mode={meeting.pipelineMode} />
          <StatusBadge status={meeting.status} />
          {ready && (
            <a href={`/api/meetings/${id}/docx`} className={buttonVariants({ variant: "outline", size: "sm", className: "ml-auto" })} download>
              Download Word
            </a>
          )}
        </div>
      </header>

      {inProgress && (
        <Card>
          <CardContent className="text-sm">
            {meeting.status === "summarizing" ? "Writing the minutes…" : "Transcribing the recording…"} This usually takes a
            few minutes. You can leave this page; you&apos;ll get an email when the minutes are ready.
          </CardContent>
        </Card>
      )}

      {meeting.status === "failed" && (
        <Card>
          <CardContent className="flex flex-wrap items-center justify-between gap-3 text-sm">
            <span className="text-destructive">{meetingErrorMessage(meeting.error)}</span>
            <Button size="sm" onClick={retry} disabled={retrying}>
              {retrying ? "Retrying…" : "Retry"}
            </Button>
          </CardContent>
        </Card>
      )}

      {ready && output && (
        <>
          <Section title="Summary">
            <p>{output.summary}</p>
            {output.highlights.length > 0 && (
              <ul className="list-disc space-y-1 pl-5">
                {output.highlights.map((h, i) => (
                  <li key={i}>{h}</li>
                ))}
              </ul>
            )}
          </Section>

          {items.length > 0 && (
            <Section title="Action points">
              <ul className="space-y-3">
                {items.map((a) => (
                  <li key={a.id} className="rounded-md border p-3">
                    <p className="font-medium">{a.task}</p>
                    <p className="text-muted-foreground">
                      {a.owner}
                      {a.dueDate ? ` · due ${a.dueDate}` : a.dueText ? ` · ${a.dueText}` : ""} · {a.priority} priority
                    </p>
                    {a.quote && <p className="mt-1 italic text-muted-foreground">“{a.quote}”</p>}
                  </li>
                ))}
              </ul>
            </Section>
          )}

          {output.minutes.length > 0 && (
            <Section title="Minutes">
              {output.minutes.map((m, i) => (
                <div key={i} className="space-y-1">
                  <p className="font-medium">
                    {m.topic} <span className="font-normal text-muted-foreground">({m.start_time})</span>
                  </p>
                  <p>{m.discussion}</p>
                  {m.resolutions.length > 0 && (
                    <ul className="list-disc pl-5">
                      {m.resolutions.map((r, j) => (
                        <li key={j}>{r}</li>
                      ))}
                    </ul>
                  )}
                </div>
              ))}
            </Section>
          )}

          {output.decisions.length > 0 && (
            <Section title="Decisions">
              <ul className="list-disc space-y-1 pl-5">
                {output.decisions.map((d, i) => (
                  <li key={i}>{d.decision}</li>
                ))}
              </ul>
            </Section>
          )}

          {(output.open_questions.length > 0 || output.uncertainties.length > 0) && (
            <Section title="Open questions">
              <ul className="list-disc space-y-1 pl-5">
                {[...output.open_questions, ...output.uncertainties].map((q, i) => (
                  <li key={i}>{q}</li>
                ))}
              </ul>
            </Section>
          )}

          {output.next_meeting && (
            <Section title="Next meeting">
              {output.next_meeting.date_text && <p>{output.next_meeting.date_text}</p>}
              {output.next_meeting.proposed_agenda.length > 0 && (
                <ul className="list-disc pl-5">
                  {output.next_meeting.proposed_agenda.map((a, i) => (
                    <li key={i}>{a}</li>
                  ))}
                </ul>
              )}
            </Section>
          )}

          {output.attendees.length > 0 && (
            <Section title="Speakers">
              <ul className="space-y-1">
                {output.attendees.map((a, i) => (
                  <li key={i}>
                    {a.label}
                    {a.suggested_name ? ` → ${a.suggested_name} (${a.confidence} confidence)` : ""}
                  </li>
                ))}
              </ul>
            </Section>
          )}
        </>
      )}
    </article>
  );
}
