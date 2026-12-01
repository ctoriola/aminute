import { describe, expect, it } from "vitest";
import {
  AudioFileDocSchema,
  MeetingDocSchema,
  ProfileDocSchema,
  audioFileId,
  audioObjectKey,
  newProfile,
} from "./firestore";

const now = new Date("2026-12-01T10:00:00Z");

describe("firestore model", () => {
  it("builds a valid default profile", () => {
    const p = newProfile("charles@example.com", now);
    expect(ProfileDocSchema.parse(p)).toEqual(p);
    expect(p.audioRetentionDays).toBe(7);
    expect(p.emailSummaries).toBe(true);
  });

  it("names audio files and objects per the spec layout", () => {
    expect(audioFileId("tab", 2)).toBe("tab-2");
    expect(audioObjectKey("u1", "m1", "mic", 0)).toBe("u1/m1/mic-0.webm");
  });

  it("rejects a meeting with an unknown status", () => {
    const meeting = {
      userId: "u1", title: null, mode: "online", pipelineMode: "free", platform: "google_meet",
      sourceHost: "meet.google.com", status: "recording", error: null, startedAt: now, endedAt: null,
      durationSeconds: null, summaryProvider: null, advancingUntil: null, lastProgressAt: null,
      createdAt: now, updatedAt: now,
    };
    expect(MeetingDocSchema.safeParse(meeting).success).toBe(true);
    expect(MeetingDocSchema.safeParse({ ...meeting, status: "done" }).success).toBe(false);
  });

  it("validates an audio file document", () => {
    const file = {
      meetingId: "m1", userId: "u1", track: "tab", segment: 0, path: "u1/m1/tab-0.webm",
      mimeType: "audio/webm", offsetMs: 0, durationMs: 1_800_000, sizeBytes: 7_000_000,
      status: "uploaded", provider: null, providerJobId: null, attempts: 0, nextAttemptAt: null,
      utterances: null, error: null, deletedAt: null, createdAt: now,
    };
    expect(AudioFileDocSchema.safeParse(file).success).toBe(true);
    expect(AudioFileDocSchema.safeParse({ ...file, segment: -1 }).success).toBe(false);
  });
});
