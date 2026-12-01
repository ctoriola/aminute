import { describe, expect, it } from "vitest";
import { actionPointsText, minutesText } from "./plainText";

const o = {
  title: "x", meeting_type: "internal" as const, summary: "We met.", attendees: [], highlights: ["One"],
  minutes: [{ topic: "Budget", start_time: "00:01:00", discussion: "Discussed.", resolutions: ["Approved"] }],
  decisions: [{ decision: "Launch on the 12th", timestamp: null }], action_items: [], open_questions: [],
  next_meeting: { date_text: "Next Tuesday", proposed_agenda: [] }, uncertainties: [], language_note: null,
};

describe("plain text", () => {
  it("formats action points without markdown", () => {
    expect(actionPointsText([{ task: "Book ads", owner: "Ngozi", dueDate: "2026-12-04", dueText: null, status: "done" }])).toBe(
      "1. Book ads (Ngozi, due 2026-12-04) (done)",
    );
  });

  it("formats the minutes", () => {
    const t = minutesText("Launch", "1 December 2026", o, []);
    expect(t).toContain("Minutes: Launch\n1 December 2026\n\nSummary\nWe met.");
    expect(t).toContain("1. Budget (00:01:00)\nDiscussed.\n   Resolved: Approved");
    expect(t).not.toMatch(/\*\*|##/);
  });
});
