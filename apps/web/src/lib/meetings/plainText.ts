import type { MinutesOutput } from "@aminute/shared";

export type PlainActionItem = { task: string; owner: string; dueDate: string | null; dueText: string | null; status?: string };

/** Action points as plain text: no markdown symbols, pastes cleanly into Gmail and WhatsApp (P4.10). */
export function actionPointsText(items: PlainActionItem[]): string {
  return items
    .map((a, i) => {
      const due = a.dueDate ? `, due ${a.dueDate}` : a.dueText ? `, ${a.dueText}` : "";
      const done = a.status === "done" ? " (done)" : "";
      return `${i + 1}. ${a.task} (${a.owner}${due})${done}`;
    })
    .join("\n");
}

/** The minutes as plain text. */
export function minutesText(title: string, dateLabel: string, o: MinutesOutput, items: PlainActionItem[]): string {
  const out: string[] = [`Minutes: ${title}`, dateLabel, "", "Summary", o.summary];
  if (o.highlights.length) out.push("", "Highlights", ...o.highlights.map((h) => `- ${h}`));
  if (items.length) out.push("", "Action points", actionPointsText(items));
  if (o.minutes.length) {
    out.push("", "Minutes");
    o.minutes.forEach((m, i) => {
      out.push(`${i + 1}. ${m.topic} (${m.start_time})`, m.discussion);
      m.resolutions.forEach((r) => out.push(`   Resolved: ${r}`));
    });
  }
  if (o.decisions.length) out.push("", "Decisions", ...o.decisions.map((d) => `- ${d.decision}`));
  if (o.open_questions.length) out.push("", "Open questions", ...o.open_questions.map((q) => `- ${q}`));
  if (o.next_meeting && (o.next_meeting.date_text || o.next_meeting.proposed_agenda.length)) {
    out.push("", "Next meeting");
    if (o.next_meeting.date_text) out.push(o.next_meeting.date_text);
    o.next_meeting.proposed_agenda.forEach((a) => out.push(`- ${a}`));
  }
  return out.join("\n");
}
