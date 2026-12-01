import { describe, expect, it } from "vitest";
import { SUMMARY_SYSTEM_PROMPT, buildSummaryUserMessage, lagosDate } from "./prompt";

describe("summary prompt", () => {
  it("has all 12 rules", () => {
    for (let i = 1; i <= 12; i++) expect(SUMMARY_SYSTEM_PROMPT).toContain(`\n${i}. `);
  });

  it("uses Lagos time for the meeting date", () => {
    // 23:30 UTC on 30 Nov is 00:30 on 1 Dec in Lagos (UTC+1).
    expect(lagosDate(new Date("2026-11-30T23:30:00Z"))).toEqual({ ymd: "2026-12-01", weekday: "Tuesday" });
  });

  it("builds the user message with defaults", () => {
    const msg = buildSummaryUserMessage({
      title: null, date: new Date("2026-12-01T09:00:00Z"), mode: "in_person", platform: null,
      recordedBy: null, organisation: null, speakerMap: { "Speaker A": "Tunde" }, transcript: "[00:00:05] Tunde: Hello",
    });
    expect(msg).toBe(
      [
        "Meeting title: Untitled",
        "Meeting date: 2026-12-01 (Tuesday)",
        "Recording mode: in-person",
        "Platform: n/a",
        'Recorded by ("Me"): the user',
        "Organisation: n/a",
        'Speaker map (confirmed names): {"Speaker A":"Tunde"}',
        "",
        "<transcript>",
        "[00:00:05] Tunde: Hello",
        "</transcript>",
      ].join("\n"),
    );
  });
});
