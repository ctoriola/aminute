import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { buildMinutesDocx, docxFileName } from "./docx";

describe("Word export", () => {
  it("makes a safe file name with the Lagos date", () => {
    expect(docxFileName('Board: "Q4" review/plan', new Date("2026-11-30T23:30:00Z"))).toBe("Minutes - Board Q4 review plan - 2026-12-01.docx");
  });

  it("contains the summary, action points and transcript with confirmed names", async () => {
    const buf = await buildMinutesDocx({
      title: "Weekly sync", date: new Date("2026-12-01T09:00:00Z"), durationSeconds: 600, mode: "online", platform: "google_meet",
      pipelineMode: "free", organisation: null,
      output: {
        title: "Weekly sync", meeting_type: "internal", summary: "The team agreed the launch date.", attendees: [], highlights: [],
        minutes: [], decisions: [], action_items: [], open_questions: [], next_meeting: null, uncertainties: [], language_note: null,
      },
      actionItems: [{ task: "Book the ads", owner: "Ngozi", dueDate: "2026-12-04", dueText: null, priority: "high", status: "open", quote: null }],
      transcript: [{ speaker: "Remote A", track: "tab", startMs: 5000, endMs: 6000, text: "Launch is on the 12th" }],
      speakerMap: { "Remote A": "Tunde" },
    });
    const dir = mkdtempSync(join(tmpdir(), "docx-"));
    const file = join(dir, "t.docx");
    writeFileSync(file, buf);
    const xml = execFileSync("unzip", ["-p", file, "word/document.xml"]).toString();
    expect(xml).toContain("The team agreed the launch date.");
    expect(xml).toContain("Book the ads");
    expect(xml).toContain("Tunde: ");
    expect(xml).toContain("Launch is on the 12th");
    expect(xml).toContain("Google Meet");
  });
});
