import { describe, expect, it } from "vitest";
import { routeTranscription, summaryFallbackFor, summaryProviderFor } from "./router";

describe("routeTranscription (spec 7.1)", () => {
  it.each([
    ["free", "mic", {}, { provider: "groq" }],
    ["free", "tab", {}, { provider: "groq" }],
    ["free", "tab", { FREE_TAB_SPEAKERS: "true" }, { provider: "gemini" }],
    ["free", "single", {}, { provider: "gemini", fallback: { provider: "groq", maxBytes: 25 * 1024 * 1024 } }],
    ["pro", "mic", {}, { provider: "assemblyai", speakerLabels: false }],
    ["pro", "tab", {}, { provider: "assemblyai", speakerLabels: true }],
    ["pro", "single", {}, { provider: "assemblyai", speakerLabels: true }],
  ] as const)("%s %s %o", (mode, track, env, expected) => {
    expect(routeTranscription(mode, track, env)).toEqual(expected);
  });

  it("picks the summary provider by mode", () => {
    expect(summaryProviderFor("free")).toBe("gemini");
    expect(summaryProviderFor("pro")).toBe("claude");
    expect(summaryFallbackFor("free")).toBe("groq");
    expect(summaryFallbackFor("pro")).toBeNull();
  });
});
