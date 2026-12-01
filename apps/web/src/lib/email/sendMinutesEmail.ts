import "server-only";

import { APP_NAME, type MinutesOutput, type PipelineMode } from "@aminute/shared";
import { lagosDate } from "@/lib/ai/prompt";
import { HttpError } from "@/lib/http/errors";
import { emailFrom, resendClient } from "./resend";

export type MinutesEmail = {
  to: string[];
  title: string;
  date: Date;
  output: MinutesOutput;
  actionItems: { task: string; owner: string; dueDate: string | null; dueText: string | null; priority: string }[];
  meetingUrl: string;
  mode: PipelineMode;
  note?: string | null;
};

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

function displayDate(date: Date): string {
  const { ymd } = lagosDate(date);
  return new Date(`${ymd}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
}

export function minutesSubject(title: string, date: Date): string {
  return `Minutes: ${title} (${displayDate(date)})`;
}

const modeFooter = (mode: PipelineMode) =>
  mode === "pro" ? "Produced in Pro mode (AssemblyAI and Claude)." : "Produced in Free mode (Groq and Google Gemini).";

/** Plain text version: no markdown symbols, reads well when pasted. */
export function minutesText(m: MinutesEmail): string {
  const lines = [`Minutes: ${m.title}`, displayDate(m.date), ""];
  if (m.note) lines.push(m.note, "");
  lines.push("Summary", m.output.summary, "");
  if (m.output.highlights.length) lines.push("Highlights", ...m.output.highlights.map((h) => `- ${h}`), "");
  if (m.actionItems.length) {
    lines.push("Action points");
    for (const a of m.actionItems) {
      const due = a.dueDate ? `, due ${a.dueDate}` : a.dueText ? `, ${a.dueText}` : "";
      lines.push(`- ${a.task} (${a.owner}${due})`);
    }
    lines.push("");
  }
  lines.push(`Open the meeting: ${m.meetingUrl}`, "", `${APP_NAME}. ${modeFooter(m.mode)}`);
  return lines.join("\n");
}

export function minutesHtml(m: MinutesEmail): string {
  const highlights = m.output.highlights.length
    ? `<h2 style="font-size:16px;margin:24px 0 8px">Highlights</h2><ul style="margin:0;padding-left:20px">${m.output.highlights
        .map((h) => `<li style="margin:0 0 6px">${esc(h)}</li>`)
        .join("")}</ul>`
    : "";
  const actions = m.actionItems.length
    ? `<h2 style="font-size:16px;margin:24px 0 8px">Action points</h2><table role="presentation" style="width:100%;border-collapse:collapse;font-size:14px">${m.actionItems
        .map(
          (a) =>
            `<tr><td style="padding:8px 0;border-top:1px solid #e2e8f0"><div style="font-weight:600">${esc(a.task)}</div><div style="color:#475569">${esc(a.owner)}${
              a.dueDate ? ` · due ${esc(a.dueDate)}` : a.dueText ? ` · ${esc(a.dueText)}` : ""
            } · ${esc(a.priority)} priority</div></td></tr>`,
        )
        .join("")}</table>`
    : "";
  return `<div style="font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;max-width:600px;margin:0 auto;padding:24px;color:#0f172a;line-height:1.5">
<p style="margin:0;color:#475569;font-size:14px">${esc(displayDate(m.date))}</p>
<h1 style="font-size:22px;margin:4px 0 16px">${esc(m.title)}</h1>
${m.note ? `<p style="margin:0 0 16px;padding:12px;background:#f1f5f9;border-radius:8px">${esc(m.note)}</p>` : ""}
<h2 style="font-size:16px;margin:16px 0 8px">Summary</h2>
<p style="margin:0">${esc(m.output.summary)}</p>
${highlights}
${actions}
<p style="margin:28px 0"><a href="${esc(m.meetingUrl)}" style="background:#0f172a;color:#fff;text-decoration:none;padding:12px 18px;border-radius:8px;display:inline-block">Open the full minutes</a></p>
<p style="margin:0;color:#64748b;font-size:12px">${esc(APP_NAME)}. ${esc(modeFooter(m.mode))}</p>
</div>`;
}

export async function sendMinutesEmail(m: MinutesEmail): Promise<void> {
  const { error } = await resendClient().emails.send({
    from: emailFrom(),
    to: m.to,
    subject: minutesSubject(m.title, m.date),
    text: minutesText(m),
    html: minutesHtml(m),
  });
  if (error) throw new HttpError(502, "email_send_failed");
}
