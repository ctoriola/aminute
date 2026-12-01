"use client";

import type { MinutesOutput, TranscriptDoc } from "@aminute/shared";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { api, friendlyError } from "@/lib/api/client";

/** Rename speaker labels (P4.8): saved to the speaker map, then optionally regenerate the minutes. */
export function SpeakersPanel(props: { meetingId: string; transcript: TranscriptDoc; output: MinutesOutput; myName: string | null }) {
  const labels = useMemo(() => [...new Set(props.transcript.utterances.map((u) => u.speaker))], [props.transcript.utterances]);
  const initial = useMemo(() => {
    const suggested = Object.fromEntries(props.output.attendees.map((a) => [a.label, a.suggested_name ?? ""]));
    return Object.fromEntries(
      labels.map((l) => [l, props.transcript.speakerMap[l] ?? (l === "Me" ? props.myName ?? "" : suggested[l] ?? "")]),
    );
  }, [labels, props.transcript.speakerMap, props.output.attendees, props.myName]);
  const [names, setNames] = useState<Record<string, string>>(initial);
  const [saving, setSaving] = useState(false);
  const [askRegenerate, setAskRegenerate] = useState(false);

  if (!labels.length) return null;
  const confirmed = (l: string) => Boolean(props.transcript.speakerMap[l]);

  const save = async () => {
    setSaving(true);
    try {
      await api(`/api/meetings/${props.meetingId}/speakers`, { method: "PATCH", body: { speakerMap: names } });
      setAskRegenerate(true);
    } catch (err) {
      toast.error(friendlyError(err));
    } finally {
      setSaving(false);
    }
  };

  const regenerate = async () => {
    try {
      await api(`/api/meetings/${props.meetingId}/regenerate`, { body: {} });
      setAskRegenerate(false);
      toast.success("Writing the minutes again with these names…");
    } catch (err) {
      toast.error(friendlyError(err));
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Speakers</CardTitle>
        <CardDescription>Confirm who is who. Names are used in the transcript, exports and regenerated minutes.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="grid gap-3 sm:grid-cols-2">
          {labels.map((l) => (
            <label key={l} className="space-y-1 text-sm">
              <span className="flex items-center gap-2 text-muted-foreground">
                {l}
                {!confirmed(l) && names[l] && <span className="text-xs">(suggested)</span>}
              </span>
              <Input value={names[l] ?? ""} maxLength={60} placeholder="Name" onChange={(e) => setNames({ ...names, [l]: e.target.value })} />
            </label>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" onClick={save} disabled={saving}>
            {saving ? "Saving…" : "Save names"}
          </Button>
          {askRegenerate && (
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <span>Regenerate the minutes with these names? Your edits will be replaced.</span>
              <Button size="sm" variant="outline" onClick={regenerate}>
                Regenerate
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setAskRegenerate(false)}>
                Not now
              </Button>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
