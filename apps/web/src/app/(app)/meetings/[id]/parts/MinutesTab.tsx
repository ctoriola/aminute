"use client";

import type { MinutesOutput } from "@aminute/shared";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { fromLines, toLines } from "./lines";

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-2">
      <h3 className="font-medium">{title}</h3>
      {children}
    </section>
  );
}

export function MinutesTab({ output, draft, setDraft }: { output: MinutesOutput; draft: MinutesOutput | null; setDraft: (o: MinutesOutput) => void }) {
  if (draft) {
    const setTopic = (i: number, patch: Partial<MinutesOutput["minutes"][number]>) =>
      setDraft({ ...draft, minutes: draft.minutes.map((t, j) => (j === i ? { ...t, ...patch } : t)) });
    return (
      <div className="space-y-6 text-sm">
        {draft.minutes.map((t, i) => (
          <div key={i} className="space-y-2 rounded-md border p-3">
            <div className="flex items-center gap-2">
              <Input aria-label={`Topic ${i + 1}`} value={t.topic} onChange={(e) => setTopic(i, { topic: e.target.value })} />
              <span className="shrink-0 text-muted-foreground">{t.start_time}</span>
            </div>
            <Textarea aria-label={`Discussion ${i + 1}`} rows={4} value={t.discussion} onChange={(e) => setTopic(i, { discussion: e.target.value })} />
            <Label className="text-muted-foreground">Resolutions (one per line)</Label>
            <Textarea rows={2} defaultValue={toLines(t.resolutions)} onChange={(e) => setTopic(i, { resolutions: fromLines(e.target.value) })} />
          </div>
        ))}
        <div className="space-y-2">
          <Label htmlFor="ed-decisions">Decisions (one per line)</Label>
          <Textarea
            id="ed-decisions"
            rows={4}
            defaultValue={toLines(draft.decisions.map((d) => d.decision))}
            onChange={(e) =>
              setDraft({
                ...draft,
                decisions: fromLines(e.target.value).map((decision, i) => ({
                  decision,
                  timestamp: draft.decisions[i]?.decision === decision ? draft.decisions[i]!.timestamp : null,
                })),
              })
            }
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="ed-questions">Open questions (one per line)</Label>
          <Textarea id="ed-questions" rows={3} defaultValue={toLines(draft.open_questions)} onChange={(e) => setDraft({ ...draft, open_questions: fromLines(e.target.value) })} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="ed-next">Next meeting</Label>
          <Input
            id="ed-next"
            value={draft.next_meeting?.date_text ?? ""}
            placeholder="For example: Next Monday, same time"
            onChange={(e) =>
              setDraft({ ...draft, next_meeting: { date_text: e.target.value || null, proposed_agenda: draft.next_meeting?.proposed_agenda ?? [] } })
            }
          />
          <Textarea
            aria-label="Proposed agenda, one per line"
            rows={3}
            placeholder="Proposed agenda, one per line"
            defaultValue={toLines(draft.next_meeting?.proposed_agenda ?? [])}
            onChange={(e) =>
              setDraft({ ...draft, next_meeting: { date_text: draft.next_meeting?.date_text ?? null, proposed_agenda: fromLines(e.target.value) } })
            }
          />
        </div>
      </div>
    );
  }

  const empty = !output.minutes.length && !output.decisions.length && !output.open_questions.length && !output.next_meeting;
  if (empty) return <p className="text-sm text-muted-foreground">No minutes were recorded for this meeting.</p>;
  return (
    <div className="space-y-6 text-sm leading-6">
      {output.minutes.length > 0 && (
        <Section title="Minutes">
          {output.minutes.map((m, i) => (
            <div key={i} className="space-y-1">
              <p className="font-medium">
                {i + 1}. {m.topic} <span className="font-normal text-muted-foreground">({m.start_time})</span>
              </p>
              <p>{m.discussion}</p>
              {m.resolutions.length > 0 && (
                <ul className="list-disc pl-5">
                  {m.resolutions.map((r, j) => (
                    <li key={j}>Resolved: {r}</li>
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
              <li key={i}>
                {d.decision}
                {d.timestamp && <span className="text-muted-foreground"> ({d.timestamp})</span>}
              </li>
            ))}
          </ul>
        </Section>
      )}
      {output.open_questions.length > 0 && (
        <Section title="Open questions">
          <ul className="list-disc space-y-1 pl-5">
            {output.open_questions.map((q, i) => (
              <li key={i}>{q}</li>
            ))}
          </ul>
        </Section>
      )}
      {output.next_meeting && (output.next_meeting.date_text || output.next_meeting.proposed_agenda.length > 0) && (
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
    </div>
  );
}
