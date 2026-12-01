"use client";

import { MinutesOutputSchema, type MinutesOutput } from "@aminute/shared";
import { CopyIcon, PencilIcon } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { IN_PROGRESS_STATUSES, meetingErrorMessage } from "@/components/meetings/StatusBadge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { api, friendlyError } from "@/lib/api/client";
import { useActionItems, useMeeting, useMeetingOutput, useTranscript } from "@/lib/data/meetings";
import { useProfile } from "@/lib/data/useProfile";
import { actionPointsText, minutesText } from "@/lib/meetings/plainText";
import { ActionsTab } from "./parts/ActionsTab";
import { MeetingHeader } from "./parts/MeetingHeader";
import { MinutesTab } from "./parts/MinutesTab";
import { SpeakersPanel } from "./parts/SpeakersPanel";
import { SummaryTab } from "./parts/SummaryTab";
import { TranscriptTab } from "./parts/TranscriptTab";

async function copy(text: string, what: string) {
  try {
    await navigator.clipboard.writeText(text);
    toast.success(`${what} copied`);
  } catch {
    toast.error("Couldn't copy. Select the text and copy it instead.");
  }
}

export function MeetingView({ id }: { id: string }) {
  const { data: meeting, loading, error } = useMeeting(id);
  const ready = meeting?.status === "ready";
  const { data: outputDoc } = useMeetingOutput(id, ready);
  const { data: items } = useActionItems(id, ready);
  const { data: transcript } = useTranscript(id, ready);
  const { profile } = useProfile();
  const [retrying, setRetrying] = useState(false);
  const [tab, setTab] = useState("summary");
  const [draft, setDraft] = useState<MinutesOutput | null>(null);
  const [saving, setSaving] = useState(false);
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

  const output = outputDoc ? (outputDoc.editedOutput ?? outputDoc.output) : null;
  const dateLabel = (meeting.startedAt ?? meeting.createdAt).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
  const title = meeting.title || output?.title || "Untitled meeting";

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

  const saveDraft = async () => {
    if (!draft) return;
    const parsed = MinutesOutputSchema.safeParse(draft);
    if (!parsed.success) return toast.error("Some fields are empty or invalid. Check the minutes and try again.");
    setSaving(true);
    try {
      await api(`/api/meetings/${id}/output`, { method: "PATCH", body: { editedOutput: parsed.data } });
      setDraft(null);
      toast.success("Minutes saved");
    } catch (err) {
      toast.error(friendlyError(err));
    } finally {
      setSaving(false);
    }
  };

  const resetToAi = async () => {
    if (!confirm("Discard your edits and go back to the AI version?")) return;
    try {
      await api(`/api/meetings/${id}/output`, { method: "PATCH", body: { reset: true } });
      setDraft(null);
      toast.success("Back to the AI version");
    } catch (err) {
      toast.error(friendlyError(err));
    }
  };

  return (
    <article className="space-y-4">
      <MeetingHeader key={meeting.title ?? ""} meeting={meeting} />

      {inProgress && (
        <Card>
          <CardContent className="text-sm">
            {meeting.status === "summarizing" ? "Writing the minutes…" : "Transcribing the recording…"} This usually takes a few
            minutes. You can leave this page; you&apos;ll get an email when the minutes are ready.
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
          {transcript && profile && (
            <SpeakersPanel key={id} meetingId={id} transcript={transcript} output={output} myName={profile.fullName} />
          )}

          <Tabs value={tab} onValueChange={(v) => setTab(String(v))}>
            <div className="flex flex-wrap items-center gap-2">
              <TabsList className="overflow-x-auto">
                <TabsTrigger value="summary">Summary</TabsTrigger>
                <TabsTrigger value="minutes">Minutes</TabsTrigger>
                <TabsTrigger value="actions">Action points{items.length ? ` (${items.length})` : ""}</TabsTrigger>
                <TabsTrigger value="transcript">Transcript</TabsTrigger>
              </TabsList>
              <div className="ml-auto flex flex-wrap gap-2">
                {(tab === "summary" || tab === "minutes") && !draft && (
                  <>
                    <Button variant="outline" size="sm" onClick={() => copy(minutesText(title, dateLabel, output, items), "Minutes")}>
                      <CopyIcon /> Copy minutes
                    </Button>
                    <Button variant="outline" size="sm" onClick={() => setDraft(structuredClone(output))}>
                      <PencilIcon /> Edit
                    </Button>
                  </>
                )}
                {tab === "actions" && items.length > 0 && (
                  <Button variant="outline" size="sm" onClick={() => copy(actionPointsText(items), "Action points")}>
                    <CopyIcon /> Copy action points
                  </Button>
                )}
              </div>
            </div>

            {draft && (tab === "summary" || tab === "minutes") && (
              <div className="sticky top-14 z-10 flex flex-wrap items-center gap-2 rounded-md border bg-background/95 p-2 text-sm backdrop-blur">
                <span className="mr-auto">Editing the minutes (both the Summary and Minutes tabs).</span>
                <Button size="sm" variant="ghost" onClick={() => setDraft(null)} disabled={saving}>
                  Cancel
                </Button>
                <Button size="sm" onClick={saveDraft} disabled={saving}>
                  {saving ? "Saving…" : "Save"}
                </Button>
              </div>
            )}
            {!draft && outputDoc?.editedOutput && (tab === "summary" || tab === "minutes") && (
              <p className="text-xs text-muted-foreground">
                You edited these minutes.{" "}
                <button className="underline underline-offset-4" onClick={resetToAi}>
                  Reset to AI version
                </button>
              </p>
            )}

            <Card>
              <CardContent>
                <TabsContent value="summary">
                  <SummaryTab output={output} draft={draft} setDraft={setDraft} />
                </TabsContent>
                <TabsContent value="minutes">
                  <MinutesTab output={output} draft={draft} setDraft={setDraft} />
                </TabsContent>
                <TabsContent value="actions">
                  <ActionsTab meetingId={id} items={items} />
                </TabsContent>
                <TabsContent value="transcript">
                  {transcript ? <TranscriptTab transcript={transcript} /> : <p className="text-sm text-muted-foreground">Loading…</p>}
                </TabsContent>
              </CardContent>
            </Card>
          </Tabs>
        </>
      )}
    </article>
  );
}
