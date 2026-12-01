import { vi } from "vitest";
vi.mock("server-only", () => ({}));
const { deletePrefix } = vi.hoisted(() => ({ deletePrefix: vi.fn().mockResolvedValue(undefined) }));
vi.mock("@/lib/storage/b2", () => ({ deletePrefix }));
process.env.FIREBASE_PROJECT_ID = "demo-aminute";

import { afterAll, describe, expect, it } from "vitest";
import { deleteApp, getApps } from "firebase-admin/app";
import { adminDb } from "@/lib/firebase/admin";
import { deleteMeeting } from "./deleteMeeting";

afterAll(async () => {
  await Promise.all(getApps().map((a) => deleteApp(a)));
});

describe("deleteMeeting (P4.13)", () => {
  it("deletes storage first, then every record of the meeting and nothing else", async () => {
    const db = adminDb();
    await db.doc("meetings/del1").set({ userId: "u1", status: "ready" });
    await db.doc("meetings/del1/audioFiles/mic-0").set({ userId: "u1" });
    await db.doc("meetings/del1/audioFiles/tab-0").set({ userId: "u1" });
    await db.doc("transcripts/del1").set({ userId: "u1" });
    await db.doc("meetingOutputs/del1").set({ userId: "u1" });
    await db.doc("actionItems/a1").set({ userId: "u1", meetingId: "del1" });
    await db.doc("actionItems/a2").set({ userId: "u1", meetingId: "other" });
    await db.doc("meetings/other").set({ userId: "u1", status: "ready" });

    await deleteMeeting("u1", "del1");

    expect(deletePrefix).toHaveBeenCalledWith("u1/del1/");
    for (const path of ["meetings/del1", "meetings/del1/audioFiles/mic-0", "meetings/del1/audioFiles/tab-0", "transcripts/del1", "meetingOutputs/del1", "actionItems/a1"]) {
      expect((await db.doc(path).get()).exists, path).toBe(false);
    }
    expect((await db.doc("actionItems/a2").get()).exists).toBe(true);
    expect((await db.doc("meetings/other").get()).exists).toBe(true);
  });

  it("keeps the records if deleting the audio fails", async () => {
    const db = adminDb();
    await db.doc("meetings/del2").set({ userId: "u1", status: "ready" });
    deletePrefix.mockRejectedValueOnce(new Error("storage down"));
    await expect(deleteMeeting("u1", "del2")).rejects.toThrow("storage down");
    expect((await db.doc("meetings/del2").get()).exists).toBe(true);
  });
});
