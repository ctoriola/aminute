import { vi } from "vitest";
vi.mock("server-only", () => ({}));

import { deleteApp, initializeApp } from "firebase-admin/app";
import { getFirestore, Timestamp, type Firestore } from "firebase-admin/firestore";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import type { MinutesOutput } from "@aminute/shared";
import type { SummaryProvider } from "@/lib/ai/types";
import type { TranscriptionProvider } from "@/lib/transcription/types";
import { advance, type AdvanceDeps } from "./advance";
import { ProviderError } from "./errors";

const PROJECT = "demo-aminute";
const app = initializeApp({ projectId: PROJECT }, "advance-test");
const db: Firestore = getFirestore(app);

let clock = new Date("2026-12-01T09:00:00Z").getTime();
const now = () => new Date(clock);
const tick = (ms: number) => {
  clock += ms;
};

const OUTPUT: MinutesOutput = {
  title: "Budget review",
  meeting_type: "internal",
  summary: "The team reviewed the budget.",
  attendees: [{ label: "Remote", suggested_name: null, confidence: "low" }],
  highlights: ["Budget due Friday"],
  minutes: [{ topic: "Budget", start_time: "00:00:01", discussion: "The budget was discussed.", resolutions: [] }],
  decisions: [],
  action_items: [
    { task: "Send the budget", owner: "Remote", due_date: "2026-12-04", due_text: "by Friday", priority: "high", timestamp: "00:00:04", quote: "send am Friday" },
  ],
  open_questions: [],
  next_meeting: null,
  uncertainties: [],
  language_note: null,
};

const LINES = { mic: "Good morning everyone, make we start", tab: "Morning, the budget is ready for review", single: "Welcome to the planning meeting" };

function fakeTranscriber(
  name: "groq" | "gemini",
  perCallMs = 1000,
  impl?: () => Promise<never>,
  realDelayMs = 0,
): TranscriptionProvider & { calls: number } {
  const p = {
    name,
    calls: 0,
    async transcribe(_audio: unknown, opts: { track: "mic" | "tab" | "single" }) {
      p.calls++;
      tick(perCallMs);
      if (realDelayMs) await new Promise((r) => setTimeout(r, realDelayMs));
      if (impl) return impl();
      return { kind: "done" as const, utterances: [{ speaker: "", startMs: 1000, endMs: 3000, text: LINES[opts.track] }] };
    },
  };
  return p;
}

function fakeSummariser(): SummaryProvider & { calls: number } {
  const s = {
    name: "gemini" as const,
    calls: 0,
    async summarise() {
      s.calls++;
      return { output: OUTPUT, model: "fake-flash", inputTokens: 10, outputTokens: 5 };
    },
  };
  return s;
}

function deps(over: Partial<AdvanceDeps> = {}): AdvanceDeps & { continued: string[]; ready: string[] } {
  const continued: string[] = [];
  const ready: string[] = [];
  return {
    db,
    now,
    budgetMs: 240_000,
    transcribers: { groq: fakeTranscriber("groq"), gemini: fakeTranscriber("gemini") },
    summarisers: { gemini: fakeSummariser() },
    signedGetUrl: async (k) => `https://signed.example/${k}`,
    continueLater: async (id) => {
      continued.push(id);
    },
    onReady: async (id) => {
      ready.push(id);
    },
    log: () => {},
    continued,
    ready,
    ...over,
  };
}

async function seed(id: string, files: { track: "mic" | "tab" | "single"; segment: number; sizeBytes?: number }[], mode: "free" | "pro" = "free") {
  const t = now();
  await db.doc(`profiles/u1`).set({ email: "u1@example.com", fullName: "Charles", organisationName: "MANDEXA", customVocabulary: ["Tunde"] });
  await db.doc(`meetings/${id}`).set({
    userId: "u1", title: null, mode: files[0]?.track === "single" ? "in_person" : "online", pipelineMode: mode,
    platform: "google_meet", sourceHost: "meet.google.com", status: "uploaded", error: null, startedAt: t, endedAt: t,
    durationSeconds: 60, summaryProvider: null, advancingUntil: null, lastProgressAt: null, createdAt: t, updatedAt: t,
  });
  for (const f of files) {
    await db.doc(`meetings/${id}/audioFiles/${f.track}-${f.segment}`).set({
      meetingId: id, userId: "u1", track: f.track, segment: f.segment, path: `u1/${id}/${f.track}-${f.segment}.webm`,
      mimeType: "audio/webm", offsetMs: f.segment * 1_800_000, durationMs: 60_000, sizeBytes: f.sizeBytes ?? 1_000_000,
      status: "uploaded", provider: null, providerJobId: null, attempts: 0, nextAttemptAt: null, utterances: null,
      error: null, deletedAt: null, createdAt: t,
    });
  }
}

const meeting = async (id: string) => (await db.doc(`meetings/${id}`).get()).data()!;
const file = async (id: string, f: string) => (await db.doc(`meetings/${id}/audioFiles/${f}`).get()).data()!;

beforeEach(async () => {
  await fetch(`http://${process.env.FIRESTORE_EMULATOR_HOST}/emulator/v1/projects/${PROJECT}/databases/(default)/documents`, { method: "DELETE" });
});

afterAll(async () => {
  await deleteApp(app);
});

describe("advance (spec 7.8)", () => {
  it("takes an online meeting from uploaded to ready", async () => {
    await seed("m1", [{ track: "mic", segment: 0 }, { track: "tab", segment: 0 }]);
    const d = deps();
    expect(await advance("m1", d)).toBe("ready");
    const m = await meeting("m1");
    expect(m.status).toBe("ready");
    expect(m.title).toBe("Budget review");
    expect(m.summaryProvider).toBe("gemini");
    expect(m.advancingUntil).toBeNull();
    const transcript = (await db.doc("transcripts/m1").get()).data()!;
    expect(transcript.utterances.map((u: { speaker: string }) => u.speaker).sort()).toEqual(["Me", "Remote"]);
    const out = (await db.doc("meetingOutputs/m1").get()).data()!;
    expect(out.promptVersion).toBe("minutes-v1.1");
    const items = await db.collection("actionItems").where("meetingId", "==", "m1").get();
    expect(items.docs.map((i) => i.get("task"))).toEqual(["Send the budget"]);
    expect(d.ready).toEqual(["m1"]);
    expect(await advance("m1", d)).toBe("nothing_to_do");
  });

  it("two parallel calls never both run", async () => {
    await seed("m2", [{ track: "mic", segment: 0 }, { track: "tab", segment: 0 }]);
    let enteredProvider!: () => void;
    const inProvider = new Promise<void>((r) => (enteredProvider = r));
    let release!: () => void;
    const gate = new Promise<void>((r) => (release = r));
    let calls = 0;
    const groq: TranscriptionProvider = {
      name: "groq",
      async transcribe(_a, opts) {
        calls++;
        enteredProvider();
        await gate;
        return { kind: "done", utterances: [{ speaker: "", startMs: 1000, endMs: 3000, text: LINES[opts.track] }] };
      },
    };
    const d = deps({ transcribers: { groq } });
    const first = advance("m2", d);
    await inProvider; // run A holds the lock and is mid-transcription
    expect(await advance("m2", d)).toBe("locked");
    release();
    expect(await first).toBe("ready");
    expect(calls).toBe(2); // each file transcribed exactly once
  });

  it("a long job continues across runs", async () => {
    const files = Array.from({ length: 7 }, (_, i) => ({ track: "mic" as const, segment: i }));
    await seed("m3", files);
    const groq = fakeTranscriber("groq", 60_000); // each call takes a minute
    const d = deps({ transcribers: { groq } });
    const outcomes = [];
    for (let run = 0; run < 6; run++) {
      const o = await advance("m3", d);
      outcomes.push(o);
      if (o !== "continued") break;
    }
    expect(outcomes[0]).toBe("continued");
    expect(outcomes.at(-1)).toBe("ready");
    expect(d.continued.length).toBe(outcomes.length - 1);
    expect(groq.calls).toBe(7);
    const t = (await db.doc("transcripts/m3").get()).data()!;
    // Consecutive "Me" lines merge into one; segment offsets put its end 6 x 30 minutes in.
    expect(t.utterances).toHaveLength(1);
    expect(t.utterances[0].endMs).toBe(6 * 1_800_000 + 3000);
  });

  it("waits on a rate limit without counting an attempt, then finishes", async () => {
    await seed("m4", [{ track: "mic", segment: 0 }]);
    let limited = true;
    const groq: TranscriptionProvider = {
      name: "groq",
      async transcribe() {
        if (limited) throw new ProviderError("rate_limited", 30_000);
        return { kind: "done", utterances: [{ speaker: "", startMs: 0, endMs: 1000, text: "We will meet on Monday" }] };
      },
    };
    const d = deps({ transcribers: { groq } });
    expect(await advance("m4", d)).toBe("waiting");
    const f = await file("m4", "mic-0");
    expect(f.status).toBe("uploaded");
    expect(f.attempts).toBe(0);
    expect((f.nextAttemptAt as Timestamp).toMillis()).toBe(clock + 30_000);
    expect(await advance("m4", d)).toBe("waiting"); // not due yet: no tight retry loop
    limited = false;
    tick(31_000);
    expect(await advance("m4", d)).toBe("ready");
  });

  it("marks the file and meeting failed after 3 failed attempts", async () => {
    await seed("m5", [{ track: "mic", segment: 0 }]);
    const groq = fakeTranscriber("groq", 1000, () => Promise.reject(new ProviderError("provider_error")));
    const d = deps({ transcribers: { groq } });
    for (let i = 0; i < 3; i++) {
      await advance("m5", d);
      tick(120_000);
    }
    expect(groq.calls).toBe(3);
    expect((await file("m5", "mic-0")).status).toBe("failed");
    expect(await meeting("m5")).toMatchObject({ status: "failed", error: "transcribing:provider_error" });
  });

  it("falls back to Groq when Gemini fails on a single track under 25 MB", async () => {
    await seed("m6", [{ track: "single", segment: 0 }]);
    const gemini = fakeTranscriber("gemini", 1000, () => Promise.reject(new ProviderError("rate_limited", 60_000)));
    const groq = fakeTranscriber("groq");
    const d = deps({ transcribers: { gemini, groq } });
    expect(await advance("m6", d)).toBe("ready");
    expect((await file("m6", "single-0")).provider).toBe("groq");
    const t = (await db.doc("transcripts/m6").get()).data()!;
    expect(t.utterances[0].speaker).toBe("Speaker");
  });

  it("retries a busy summary provider in the same run, then finishes", async () => {
    await seed("m7", [{ track: "mic", segment: 0 }]);
    let calls = 0;
    const gemini: SummaryProvider = {
      name: "gemini",
      async summarise() {
        calls++;
        if (calls <= 2) throw new ProviderError("unavailable", 30_000, "http_503 high demand");
        return { output: OUTPUT, model: "fake" };
      },
    };
    const slept: number[] = [];
    const d = deps({ summarisers: { gemini }, sleep: async (ms) => { slept.push(ms); tick(ms); } });
    expect(await advance("m7", d)).toBe("ready");
    expect(calls).toBe(3);
    expect(slept).toEqual([10_000, 25_000]);
  });

  it("waits while the summary provider stays busy, and fails after 5 busy runs", async () => {
    await seed("m8", [{ track: "mic", segment: 0 }]);
    const gemini: SummaryProvider = {
      name: "gemini",
      async summarise() {
        throw new ProviderError("unavailable", 30_000, "http_503");
      },
    };
    const d = deps({ summarisers: { gemini }, sleep: async (ms) => tick(ms) });
    expect(await advance("m8", d)).toBe("waiting");
    expect(await meeting("m8")).toMatchObject({ status: "summarizing", error: "summarizing:unavailable", summaryBusyRuns: 1 });
    for (let i = 0; i < 4; i++) {
      tick(180_000);
      await advance("m8", d);
    }
    expect(await meeting("m8")).toMatchObject({ status: "failed", error: "summarizing:provider_busy" });
  });

  it("treats a busy transcription provider like a rate limit", async () => {
    await seed("m9", [{ track: "mic", segment: 0 }]);
    let busy = true;
    const groq: TranscriptionProvider = {
      name: "groq",
      async transcribe() {
        if (busy) throw new ProviderError("unavailable", 30_000);
        return { kind: "done", utterances: [{ speaker: "", startMs: 0, endMs: 1000, text: "Shall we begin the review" }] };
      },
    };
    const d = deps({ transcribers: { groq }, sleep: async (ms) => tick(ms) });
    expect(await advance("m9", d)).toBe("waiting");
    expect((await file("m9", "mic-0")).attempts).toBe(0);
    busy = false;
    tick(31_000);
    expect(await advance("m9", d)).toBe("ready");
  });

  it("switches to Groq at once when Gemini is busy writing the minutes", async () => {
    await seed("m10", [{ track: "mic", segment: 0 }]);
    const gemini: SummaryProvider = { name: "gemini", async summarise() { throw new ProviderError("unavailable", 30_000, "http_503"); } };
    const groq: SummaryProvider = { name: "groq", async summarise() { return { output: OUTPUT, model: "openai/gpt-oss-120b" }; } };
    const slept: number[] = [];
    const d = deps({ summarisers: { gemini, groq }, sleep: async (ms) => { slept.push(ms); } });
    expect(await advance("m10", d)).toBe("ready");
    expect(slept).toEqual([]); // no waiting
    expect((await meeting("m10")).summaryProvider).toBe("groq");
    expect((await db.doc("meetingOutputs/m10").get()).get("provider")).toBe("groq");
  });

  it("fails with Gemini's error when both fail for real", async () => {
    await seed("m11", [{ track: "mic", segment: 0 }]);
    const gemini: SummaryProvider = { name: "gemini", async summarise() { throw new ProviderError("invalid_output"); } };
    const groq: SummaryProvider = { name: "groq", async summarise() { throw new ProviderError("provider_error", undefined, "http_400"); } };
    const d = deps({ summarisers: { gemini, groq }, sleep: async () => {} });
    expect(await advance("m11", d)).toBe("failed");
    expect((await meeting("m11")).error).toBe("summarizing:invalid_output");
  });

  it("skips Groq for a meeting too long for it, and keeps retrying with Gemini", async () => {
    await seed("m12", [{ track: "mic", segment: 0 }]);
    let geminiCalls = 0;
    let groqCalls = 0;
    const gemini: SummaryProvider = {
      name: "gemini",
      async summarise() {
        geminiCalls++;
        if (geminiCalls === 1) throw new ProviderError("unavailable", 30_000, "http_503");
        return { output: OUTPUT, model: "fake-flash" };
      },
    };
    // A limit smaller than this meeting's prompt.
    const groq: SummaryProvider = { name: "groq", maxInputTokens: 10, async summarise() { groqCalls++; return { output: OUTPUT, model: "g" }; } };
    const d = deps({ summarisers: { gemini, groq }, sleep: async (ms) => tick(ms) });
    expect(await advance("m12", d)).toBe("ready");
    expect(groqCalls).toBe(0);
    expect(geminiCalls).toBe(2);
    expect((await meeting("m12")).summaryProvider).toBe("gemini");
  });
});

