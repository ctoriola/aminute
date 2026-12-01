"use client";

import type { MinutesOutput } from "@aminute/shared";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { fromLines, toLines } from "./lines";

export function SummaryTab({ output, draft, setDraft }: { output: MinutesOutput; draft: MinutesOutput | null; setDraft: (o: MinutesOutput) => void }) {
  if (draft) {
    return (
      <div className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="ed-summary">Summary</Label>
          <Textarea id="ed-summary" rows={5} value={draft.summary} onChange={(e) => setDraft({ ...draft, summary: e.target.value })} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="ed-highlights">Highlights (one per line)</Label>
          <Textarea id="ed-highlights" rows={6} defaultValue={toLines(draft.highlights)} onChange={(e) => setDraft({ ...draft, highlights: fromLines(e.target.value) })} />
        </div>
      </div>
    );
  }
  return (
    <div className="space-y-4 text-sm leading-6">
      <p>{output.summary}</p>
      {output.highlights.length > 0 && (
        <div className="space-y-1">
          <h3 className="font-medium">Highlights</h3>
          <ul className="list-disc space-y-1 pl-5">
            {output.highlights.map((h, i) => (
              <li key={i}>{h}</li>
            ))}
          </ul>
        </div>
      )}
      {output.uncertainties.length > 0 && (
        <div className="space-y-1">
          <h3 className="font-medium">Points to check</h3>
          <ul className="list-disc space-y-1 pl-5 text-muted-foreground">
            {output.uncertainties.map((u, i) => (
              <li key={i}>{u}</li>
            ))}
          </ul>
        </div>
      )}
      {output.language_note && <p className="text-muted-foreground italic">{output.language_note}</p>}
    </div>
  );
}
