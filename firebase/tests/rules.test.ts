import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from "@firebase/rules-unit-testing";
import { doc, getDoc, setDoc, updateDoc, deleteDoc, collection, getDocs, query, where } from "firebase/firestore";
import { afterAll, beforeAll, beforeEach, describe, it } from "vitest";

const rules = readFileSync(fileURLToPath(new URL("../firestore.rules", import.meta.url)), "utf8");

let env: RulesTestEnvironment;

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: "demo-aminute",
    firestore: { rules, host: "127.0.0.1", port: 8080 },
  });
});

afterAll(async () => {
  await env?.cleanup();
});

beforeEach(async () => {
  await env.clearFirestore();
  // Seed as the server (rules bypassed), the way firebase-admin writes.
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await setDoc(doc(db, "profiles/alice"), { email: "a@example.com" });
    await setDoc(doc(db, "profiles/bob"), { email: "b@example.com" });
    await setDoc(doc(db, "meetings/mA"), { userId: "alice", status: "ready" });
    await setDoc(doc(db, "meetings/mB"), { userId: "bob", status: "ready" });
    await setDoc(doc(db, "meetings/mA/audioFiles/tab-0"), { userId: "alice", meetingId: "mA" });
    await setDoc(doc(db, "meetings/mB/audioFiles/tab-0"), { userId: "bob", meetingId: "mB" });
    await setDoc(doc(db, "transcripts/mA"), { userId: "alice", text: "x" });
    await setDoc(doc(db, "transcripts/mB"), { userId: "bob", text: "y" });
    await setDoc(doc(db, "meetingOutputs/mB"), { userId: "bob" });
    await setDoc(doc(db, "actionItems/iA"), { userId: "alice", meetingId: "mA" });
    await setDoc(doc(db, "actionItems/iB"), { userId: "bob", meetingId: "mB" });
    await setDoc(doc(db, "authCodes/somehash"), { codeHash: "h" });
  });
});

const alice = () => env.authenticatedContext("alice").firestore();
const anon = () => env.unauthenticatedContext().firestore();

describe("reads", () => {
  it("a user reads their own profile, meeting, audio file, transcript and action item", async () => {
    const db = alice();
    await assertSucceeds(getDoc(doc(db, "profiles/alice")));
    await assertSucceeds(getDoc(doc(db, "meetings/mA")));
    await assertSucceeds(getDoc(doc(db, "meetings/mA/audioFiles/tab-0")));
    await assertSucceeds(getDoc(doc(db, "transcripts/mA")));
    await assertSucceeds(getDoc(doc(db, "actionItems/iA")));
  });

  it("user A cannot read user B's documents", async () => {
    const db = alice();
    await assertFails(getDoc(doc(db, "profiles/bob")));
    await assertFails(getDoc(doc(db, "meetings/mB")));
    await assertFails(getDoc(doc(db, "meetings/mB/audioFiles/tab-0")));
    await assertFails(getDoc(doc(db, "transcripts/mB")));
    await assertFails(getDoc(doc(db, "meetingOutputs/mB")));
    await assertFails(getDoc(doc(db, "actionItems/iB")));
  });

  it("list queries must be scoped to the user's own documents", async () => {
    const db = alice();
    await assertSucceeds(getDocs(query(collection(db, "meetings"), where("userId", "==", "alice"))));
    await assertFails(getDocs(collection(db, "meetings")));
    await assertFails(getDocs(query(collection(db, "meetings"), where("userId", "==", "bob"))));
  });

  it("signed-out users read nothing", async () => {
    const db = anon();
    await assertFails(getDoc(doc(db, "profiles/alice")));
    await assertFails(getDoc(doc(db, "meetings/mA")));
  });

  it("nobody reads sign-in codes", async () => {
    await assertFails(getDoc(doc(alice(), "authCodes/somehash")));
    await assertFails(getDoc(doc(anon(), "authCodes/somehash")));
  });
});

describe("writes go through the API only", () => {
  it("a user cannot create, update or delete even their own documents", async () => {
    const db = alice();
    await assertFails(setDoc(doc(db, "meetings/new"), { userId: "alice", status: "recording" }));
    await assertFails(updateDoc(doc(db, "meetings/mA"), { status: "failed" }));
    await assertFails(deleteDoc(doc(db, "meetings/mA")));
    await assertFails(updateDoc(doc(db, "profiles/alice"), { fullName: "Alice" }));
    await assertFails(setDoc(doc(db, "actionItems/x"), { userId: "alice", meetingId: "mA" }));
  });

  it("a user cannot write another user's documents", async () => {
    await assertFails(updateDoc(doc(alice(), "meetings/mB"), { userId: "alice" }));
  });
});
