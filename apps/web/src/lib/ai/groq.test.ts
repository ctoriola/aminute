import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { createGroqSummariser } from "./groq";

const valid = {
  title: "Shop meeting", meeting_type: "internal", summary: "The team met.", attendees: [], highlights: ["Opay is main"],
  minutes: [], decisions: [], action_items: [], open_questions: [], next_meeting: null, uncertainties: [], language_note: null,
};
const reply = (content: string) => ({ choices: [{ message: { content } }], usage: { prompt_tokens: 900, completion_tokens: 300 } });

describe("groq summary", () => {
  it("declares a default size limit for long meetings", () => {
    delete process.env.GROQ_SUMMARY_MAX_INPUT_TOKENS;
    expect(createGroqSummariser({ chat: { completions: { create: vi.fn() } } } as never).maxInputTokens).toBe(6000);
  });

  it("asks for the minutes JSON schema and returns validated output", async () => {
    const create = vi.fn().mockResolvedValue(reply(JSON.stringify(valid)));
    const res = await createGroqSummariser({ chat: { completions: { create } } } as never).summarise({ system: "s", user: "u" });
    expect(res.output.title).toBe("Shop meeting");
    expect(res.inputTokens).toBe(900);
    const params = create.mock.calls[0]![0];
    expect(params.model).toBe("openai/gpt-oss-120b");
    expect(params.response_format.type).toBe("json_schema");
    expect(JSON.stringify(params.response_format.json_schema.schema)).toContain("action_items");
    expect(params.messages).toEqual([{ role: "system", content: "s" }, { role: "user", content: "u" }]);
  });

  it("retries once on invalid JSON", async () => {
    const create = vi.fn().mockResolvedValueOnce(reply("{oops")).mockResolvedValueOnce(reply(JSON.stringify(valid)));
    await createGroqSummariser({ chat: { completions: { create } } } as never).summarise({ system: "s", user: "u" });
    expect(create).toHaveBeenCalledTimes(2);
  });

  it("maps 429 to rate_limited and 503 to unavailable", async () => {
    const limited = vi.fn().mockRejectedValue({ status: 429, headers: new Headers({ "retry-after": "7" }) });
    await expect(createGroqSummariser({ chat: { completions: { create: limited } } } as never).summarise({ system: "s", user: "u" })).rejects.toMatchObject({ code: "rate_limited", retryAfterMs: 7000 });
    const busy = vi.fn().mockRejectedValue({ status: 503 });
    await expect(createGroqSummariser({ chat: { completions: { create: busy } } } as never).summarise({ system: "s", user: "u" })).rejects.toMatchObject({ code: "unavailable" });
  });
});
