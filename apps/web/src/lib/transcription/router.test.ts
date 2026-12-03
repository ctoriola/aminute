import { describe, expect, it } from "vitest";
import { routeTranscription, summaryFallbackFor, summaryProviderFor } from "./router";

describe("routeTranscription (spec 7.1)", () => {
  const geminiFirst = { provider: "gemini", fallback: { provider: "groq", maxBytes: 25 * 1024 * 1024 } };
  const groqFirst = { provider: "groq", fallback: { provider: "gemini", maxBytes: Number.POSITIVE_INFINITY } };
  it.each([
    ["free", "mic", {}, geminiFirst],
    ["free", "tab", {}, geminiFirst],
    ["free", "single", {}, geminiFirst],
    ["free", "mic", { FREE_PRIMARY_TRANSCRIBER: "groq" }, groqFirst],
    ["free", "tab", { FREE_PRIMARY_TRANSCRIBER: "groq" }, groqFirst],
    ["free", "single", { FREE_PRIMARY_TRANSCRIBER: "groq" }, geminiFirst],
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
