import "server-only";

import { APP_NAME } from "@aminute/shared";
import { Document, Page, StyleSheet, Text, View, renderToBuffer } from "@react-pdf/renderer";
import { lagosDate } from "@/lib/ai/prompt";
import type { MinutesDocInput } from "./docx";

const INK = "#0f2a44";
const MUTED = "#555555";
const LINE = "#c9d2dc";

const s = StyleSheet.create({
  page: { paddingTop: 48, paddingBottom: 56, paddingHorizontal: 48, fontFamily: "Helvetica", fontSize: 10.5, lineHeight: 1.45, color: "#111111" },
  org: { fontSize: 9, fontFamily: "Helvetica-Bold", color: MUTED, marginBottom: 4 },
  title: { fontSize: 20, lineHeight: 1.2, fontFamily: "Helvetica-Bold", color: INK, marginBottom: 6 },
  meta: { color: MUTED, marginBottom: 12 },
  h2: { fontSize: 13, lineHeight: 1.2, fontFamily: "Helvetica-Bold", color: INK, marginTop: 14, marginBottom: 6 },
  h3: { fontFamily: "Helvetica-Bold", marginTop: 8, marginBottom: 2 },
  p: { marginBottom: 6 },
  muted: { color: MUTED },
  bullet: { flexDirection: "row", marginBottom: 3 },
  dot: { width: 12 },
  bulletText: { flex: 1 },
  table: { borderWidth: 1, borderColor: LINE, marginTop: 2 },
  row: { flexDirection: "row", borderBottomWidth: 1, borderColor: LINE },
  head: { backgroundColor: "#e7ecf2", fontFamily: "Helvetica-Bold" },
  cell: { padding: 4 },
  footer: { position: "absolute", bottom: 24, left: 48, right: 48, textAlign: "center", fontSize: 8.5, color: MUTED },
});

/** The standard PDF fonts can't draw ₦; write NGN instead. */
const t = (text: string) => text.replace(/₦\s?/g, "NGN ");

function Bullets({ items }: { items: string[] }) {
  return (
    <View>
      {items.map((item, i) => (
        <View key={i} style={s.bullet} wrap={false}>
          <Text style={s.dot}>•</Text>
          <Text style={s.bulletText}>{t(item)}</Text>
        </View>
      ))}
    </View>
  );
}

const COLS = [
  { label: "Action", width: "44%" },
  { label: "Owner", width: "18%" },
  { label: "Due", width: "18%" },
  { label: "Priority", width: "10%" },
  { label: "Status", width: "10%" },
] as const;

function MinutesPdf({ m }: { m: MinutesDocInput }) {
  const o = m.output;
  const { ymd, weekday } = lagosDate(m.date);
  const dateLabel = `${weekday} ${new Date(`${ymd}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" })}`;
  const minutes = m.durationSeconds ? Math.round(m.durationSeconds / 60) : null;
  return (
    <Document title={`Minutes: ${m.title}`} author={APP_NAME} creator={APP_NAME}>
      <Page size="A4" style={s.page}>
        {m.organisation && <Text style={s.org}>{t(m.organisation.toUpperCase())}</Text>}
        <Text style={s.title}>{t(`Minutes: ${m.title}`)}</Text>
        <Text style={s.meta}>{[dateLabel, minutes ? `${minutes} minutes` : null].filter(Boolean).join("  ·  ")}</Text>

        {o.attendees.length > 0 && (
          <>
            <Text style={s.h2}>Attendees</Text>
            <Bullets
              items={o.attendees.map((a) => {
                const confirmed = m.speakerMap[a.label]?.trim();
                if (confirmed) return `${confirmed} (${a.label})`;
                return a.suggested_name ? `${a.label}, possibly ${a.suggested_name}` : a.label;
              })}
            />
          </>
        )}

        <Text style={s.h2}>Summary</Text>
        <Text style={s.p}>{t(o.summary)}</Text>
        {o.highlights.length > 0 && (
          <>
            <Text style={s.h2}>Highlights</Text>
            <Bullets items={o.highlights} />
          </>
        )}

        {m.actionItems.length > 0 && (
          <>
            <Text style={s.h2}>Action points</Text>
            <View style={s.table}>
              <View style={[s.row, s.head]} fixed>
                {COLS.map((c) => (
                  <Text key={c.label} style={[s.cell, { width: c.width }]}>
                    {c.label}
                  </Text>
                ))}
              </View>
              {m.actionItems.map((a, i) => (
                <View key={i} style={s.row} wrap={false}>
                  <Text style={[s.cell, { width: COLS[0].width }]}>{t(a.task)}</Text>
                  <Text style={[s.cell, { width: COLS[1].width }]}>{t(a.owner)}</Text>
                  <Text style={[s.cell, { width: COLS[2].width }]}>{a.dueDate ?? a.dueText ?? ""}</Text>
                  <Text style={[s.cell, { width: COLS[3].width }]}>{a.priority[0]!.toUpperCase() + a.priority.slice(1)}</Text>
                  <Text style={[s.cell, { width: COLS[4].width }]}>{a.status === "done" ? "Done" : "Open"}</Text>
                </View>
              ))}
            </View>
          </>
        )}

        {o.minutes.length > 0 && (
          <>
            <Text style={s.h2}>Minutes</Text>
            {o.minutes.map((topic, i) => (
              <View key={i}>
                <Text style={s.h3}>
                  {t(`${i + 1}. ${topic.topic}`)} <Text style={s.muted}>({topic.start_time})</Text>
                </Text>
                <Text style={s.p}>{t(topic.discussion)}</Text>
                {topic.resolutions.length > 0 && <Bullets items={topic.resolutions.map((r) => `Resolved: ${r}`)} />}
              </View>
            ))}
          </>
        )}

        {o.decisions.length > 0 && (
          <>
            <Text style={s.h2}>Decisions</Text>
            <Bullets items={o.decisions.map((d) => d.decision)} />
          </>
        )}
        {o.open_questions.length > 0 && (
          <>
            <Text style={s.h2}>Open questions</Text>
            <Bullets items={o.open_questions} />
          </>
        )}
        {o.next_meeting && (o.next_meeting.date_text || o.next_meeting.proposed_agenda.length > 0) && (
          <>
            <Text style={s.h2}>Next meeting</Text>
            {o.next_meeting.date_text && <Text style={s.p}>{t(o.next_meeting.date_text)}</Text>}
            {o.next_meeting.proposed_agenda.length > 0 && <Bullets items={o.next_meeting.proposed_agenda} />}
          </>
        )}

        <Text
          style={s.footer}
          fixed
          render={({ pageNumber, totalPages }) => `${APP_NAME} · ${m.pipelineMode === "pro" ? "Pro mode" : "Free mode"} · Page ${pageNumber} of ${totalPages}`}
        />
      </Page>
    </Document>
  );
}

export function buildMinutesPdf(m: MinutesDocInput): Promise<Buffer> {
  return renderToBuffer(<MinutesPdf m={m} />);
}

export function pdfFileName(title: string, date: Date): string {
  const safe = title.replace(/[\\/:*?"<>|\r\n]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 80) || "Meeting";
  return `Minutes - ${safe} - ${lagosDate(date).ymd}.pdf`;
}
