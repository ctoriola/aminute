import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { geminiApiVersion, geminiModel } from "./gemini-client";

describe("gemini client settings", () => {
  it("uses v1beta and the Flash alias by default", () => {
    delete process.env.GEMINI_API_VERSION;
    delete process.env.GEMINI_MODEL;
    expect(geminiApiVersion()).toBe("v1beta");
    expect(geminiModel()).toBe("gemini-flash-latest");
  });

  it("trims a pasted model name", () => {
    process.env.GEMINI_MODEL = " gemini-2.5-flash \n";
    expect(geminiModel()).toBe("gemini-2.5-flash");
    delete process.env.GEMINI_MODEL;
  });
});
