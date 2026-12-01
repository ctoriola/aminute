import "server-only";

import { APP_NAME, type MergedUtterance, type MinutesOutput, type PipelineMode } from "@aminute/shared";
import {
  AlignmentType,
  BorderStyle,
  Document,
  Footer,
  HeadingLevel,
  Packer,
  PageNumber,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from "docx";
import { lagosDate } from "@/lib/ai/prompt";
import { msToClock } from "@/lib/pipeline/formatTranscript";

export type MinutesDocInput = {
  title: string;
  date: Date;
  durationSeconds: number | null;
  mode: "online" | "in_person" | "upload";
  platform: string | null;
  pipelineMode: PipelineMode;
  organisation: string | null;
  output: MinutesOutput;
  actionItems: { task: string; owner: string; dueDate: string | null; dueText: string | null; priority: string; status: string; quote: string | null }[];
  transcript: MergedUtterance[];
  speakerMap: Record<string, string>;
};

const FONT = "Calibri";
const MUTED = "555555";
const MODE_LABEL = { online: "Online meeting", in_person: "In-person meeting", upload: "Uploaded recording" } as const;
const PLATFORM_LABEL: Record<string, string> = { google_meet: "Google Meet", zoom: "Zoom", teams: "Microsoft Teams", webex: "Webex", other: "Other" };

function displayDate(date: Date): string {
  const { ymd, weekday } = lagosDate(date);
  const d = new Date(`${ymd}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
  return `${weekday} ${d}`;
}

function duration(seconds: number | null): string | null {
  if (!seconds) return null;
  const m = Math.round(seconds / 60);
  return m < 60 ? `${m} minutes` : `${Math.floor(m / 60)} h ${m % 60} min`;
}

const heading = (text: string) => new Paragraph({ text, heading: HeadingLevel.HEADING_2, spacing: { before: 320, after: 120 } });
const para = (text: string, opts: { muted?: boolean; italics?: boolean; bold?: boolean } = {}) =>
  new Paragraph({
    spacing: { after: 120 },
    children: [new TextRun({ text, color: opts.muted ? MUTED : undefined, italics: opts.italics, bold: opts.bold })],
  });
const bullets = (items: string[]) => items.map((t) => new Paragraph({ text: t, bullet: { level: 0 }, spacing: { after: 60 } }));

function cell(text: string, opts: { header?: boolean; width?: number } = {}) {
  return new TableCell({
    width: opts.width ? { size: opts.width, type: WidthType.PERCENTAGE } : undefined,
    shading: opts.header ? { type: ShadingType.CLEAR, color: "auto", fill: "E7ECF2" } : undefined,
    margins: { top: 60, bottom: 60, left: 100, right: 100 },
    children: [new Paragraph({ children: [new TextRun({ text, bold: opts.header })] })],
  });
}

function actionTable(items: MinutesDocInput["actionItems"]): Table {
  const widths = [44, 18, 18, 10, 10];
  const header = new TableRow({
    tableHeader: true,
    children: ["Action", "Owner", "Due", "Priority", "Status"].map((h, i) => cell(h, { header: true, width: widths[i] })),
  });
  const rows = items.map(
    (a) =>
      new TableRow({
        children: [
          cell(a.task, { width: widths[0] }),
          cell(a.owner, { width: widths[1] }),
          cell(a.dueDate ?? a.dueText ?? "", { width: widths[2] }),
          cell(a.priority[0]!.toUpperCase() + a.priority.slice(1), { width: widths[3] }),
          cell(a.status === "done" ? "Done" : "Open", { width: widths[4] }),
        ],
      }),
  );
  const line = { style: BorderStyle.SINGLE, size: 4, color: "C9D2DC" };
  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: { top: line, bottom: line, left: line, right: line, insideHorizontal: line, insideVertical: line },
    rows: [header, ...rows],
  });
}

/** The whole meeting record as a Word document (summary, minutes, decisions, actions, transcript). */
export async function buildMinutesDocx(m: MinutesDocInput): Promise<Buffer> {
  const o = m.output;
  const name = (label: string) => m.speakerMap[label]?.trim() || label;
  const meta = [
    displayDate(m.date),
    duration(m.durationSeconds),
    m.platform ? PLATFORM_LABEL[m.platform] ?? m.platform : MODE_LABEL[m.mode],
  ].filter(Boolean) as string[];

  const children: (Paragraph | Table)[] = [];
  if (m.organisation) children.push(para(m.organisation.toUpperCase(), { muted: true, bold: true }));
  children.push(new Paragraph({ text: `Minutes: ${m.title}`, heading: HeadingLevel.TITLE, spacing: { after: 120 } }));
  children.push(para(meta.join("  ·  "), { muted: true }));

  if (o.attendees.length) {
    children.push(heading("Attendees"));
    children.push(
      ...bullets(
        o.attendees.map((a) => {
          const confirmed = m.speakerMap[a.label]?.trim();
          if (confirmed) return `${confirmed} (${a.label})`;
          return a.suggested_name ? `${a.label}, possibly ${a.suggested_name}` : a.label;
        }),
      ),
    );
  }

  children.push(heading("Summary"), para(o.summary));
  if (o.highlights.length) children.push(heading("Highlights"), ...bullets(o.highlights));

  if (m.actionItems.length) {
    children.push(heading("Action points"), actionTable(m.actionItems));
    const quotes = m.actionItems.filter((a) => a.quote);
    if (quotes.length) {
      children.push(new Paragraph({ spacing: { before: 200, after: 80 }, children: [new TextRun({ text: "Original wording", bold: true, color: MUTED })] }));
      children.push(...quotes.map((a) => new Paragraph({ bullet: { level: 0 }, children: [new TextRun({ text: `${a.task}: “${a.quote}”`, italics: true, color: MUTED })] })));
    }
  }

  if (o.minutes.length) {
    children.push(heading("Minutes"));
    o.minutes.forEach((topic, i) => {
      children.push(
        new Paragraph({
          heading: HeadingLevel.HEADING_3,
          spacing: { before: 200, after: 80 },
          children: [new TextRun(`${i + 1}. ${topic.topic}`), new TextRun({ text: `  (${topic.start_time})`, color: MUTED })],
        }),
        para(topic.discussion),
      );
      if (topic.resolutions.length) children.push(...bullets(topic.resolutions.map((r) => `Resolved: ${r}`)));
    });
  }

  if (o.decisions.length) children.push(heading("Decisions"), ...bullets(o.decisions.map((d) => (d.timestamp ? `${d.decision} (${d.timestamp})` : d.decision))));
  if (o.open_questions.length) children.push(heading("Open questions"), ...bullets(o.open_questions));
  if (o.next_meeting && (o.next_meeting.date_text || o.next_meeting.proposed_agenda.length)) {
    children.push(heading("Next meeting"));
    if (o.next_meeting.date_text) children.push(para(o.next_meeting.date_text));
    if (o.next_meeting.proposed_agenda.length) children.push(para("Proposed agenda:", { bold: true }), ...bullets(o.next_meeting.proposed_agenda));
  }
  if (o.uncertainties.length) children.push(heading("Points to check"), ...bullets(o.uncertainties));
  if (o.language_note) children.push(para(o.language_note, { muted: true, italics: true }));

  if (m.transcript.length) {
    children.push(new Paragraph({ text: "Transcript", heading: HeadingLevel.HEADING_2, pageBreakBefore: true, spacing: { after: 120 } }));
    for (const u of m.transcript) {
      children.push(
        new Paragraph({
          spacing: { after: 80 },
          children: [
            new TextRun({ text: `[${msToClock(u.startMs)}] `, color: MUTED }),
            new TextRun({ text: `${name(u.speaker)}: `, bold: true }),
            new TextRun(u.text),
          ],
        }),
      );
    }
  }

  const footerText = `${APP_NAME} · ${m.pipelineMode === "pro" ? "Pro mode" : "Free mode"} · Page `;
  const doc = new Document({
    creator: APP_NAME,
    title: `Minutes: ${m.title}`,
    styles: {
      default: { document: { run: { font: FONT, size: 22 } } },
      paragraphStyles: [
        { id: "Title", name: "Title", basedOn: "Normal", run: { font: FONT, size: 40, bold: true, color: "0F2A44" } },
        { id: "Heading2", name: "Heading 2", basedOn: "Normal", next: "Normal", run: { font: FONT, size: 28, bold: true, color: "0F2A44" } },
        { id: "Heading3", name: "Heading 3", basedOn: "Normal", next: "Normal", run: { font: FONT, size: 24, bold: true } },
      ],
    },
    sections: [
      {
        properties: { page: { margin: { top: 1134, bottom: 1134, left: 1134, right: 1134 } } },
        footers: {
          default: new Footer({
            children: [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [new TextRun({ text: footerText, color: MUTED, size: 18 }), new TextRun({ children: [PageNumber.CURRENT], color: MUTED, size: 18 })],
              }),
            ],
          }),
        },
        children,
      },
    ],
  });
  return Packer.toBuffer(doc);
}

/** "Minutes - Shop meeting - 2026-12-01.docx", safe for Content-Disposition. */
export function docxFileName(title: string, date: Date): string {
  const safe = title.replace(/[\\/:*?"<>|\r\n]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 80) || "Meeting";
  return `Minutes - ${safe} - ${lagosDate(date).ymd}.docx`;
}
