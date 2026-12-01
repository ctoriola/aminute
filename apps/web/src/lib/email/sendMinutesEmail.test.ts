import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { minutesHtml, minutesSubject, minutesText, type MinutesEmail } from "./sendMinutesEmail";

const email: MinutesEmail = {
  to: ["a@example.com"],
  title: "Shop <meeting>",
  date: new Date("2026-12-01T09:00:00Z"),
  output: {
    title: "x", meeting_type: "internal", summary: "The team met & agreed.", attendees: [], highlights: ["Opay is main"],
    minutes: [], decisions: [], action_items: [], open_questions: [], next_meeting: null, uncertainties: [], language_note: null,
  },
  actionItems: [{ task: "Call Moniepoint", owner: "Tunde", dueDate: "2026-12-02", dueText: "tomorrow", priority: "medium" }],
  meetingUrl: "https://aminute-web.vercel.app/meetings/m1",
  mode: "free",
};

describe("minutes email", () => {
  it("uses the spec subject", () => {
    expect(minutesSubject("Weekly sync", new Date("2026-12-01T09:00:00Z"))).toBe("Minutes: Weekly sync (1 December 2026)");
  });

  it("escapes HTML and shows the mode in the footer", () => {
    const html = minutesHtml(email);
    expect(html).toContain("Shop &lt;meeting&gt;");
    expect(html).toContain("The team met &amp; agreed.");
    expect(html).toContain("Free mode (Groq and Google Gemini)");
    expect(html).toContain('href="https://aminute-web.vercel.app/meetings/m1"');
  });

  it("has a plain text version without markdown", () => {
    const text = minutesText(email);
    expect(text).toContain("- Call Moniepoint (Tunde, due 2026-12-02)");
    expect(text).not.toMatch(/[*#_]{2}/);
  });
});
