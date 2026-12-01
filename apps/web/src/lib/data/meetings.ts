"use client";

import {
  COLLECTIONS,
  type ActionItemDoc,
  type MeetingDoc,
  type MeetingOutputDoc,
  type TranscriptDoc,
} from "@aminute/shared";
import { collection, doc, onSnapshot, query, where } from "firebase/firestore";
import { useEffect, useState } from "react";
import { useAuth } from "@/components/auth/AuthProvider";
import { firebaseClient } from "@/lib/firebase/client";
import { withDates } from "./firestoreDates";

export type Meeting = MeetingDoc & { id: string };
export type ActionItem = ActionItemDoc & { id: string };

type Live<T> = { data: T; loading: boolean; error: boolean };

/** The signed-in user's meetings, newest first (live). Sorted here, so no composite index is needed. */
export function useMeetings(): Live<Meeting[]> {
  const { user } = useAuth();
  const [state, setState] = useState<Live<Meeting[]>>({ data: [], loading: true, error: false });
  useEffect(() => {
    if (!user) return;
    const q = query(collection(firebaseClient().db, COLLECTIONS.meetings), where("userId", "==", user.uid));
    return onSnapshot(
      q,
      (snap) => {
        const rows = snap.docs.map((d) => ({ ...withDates<MeetingDoc>(d.data()), id: d.id }));
        rows.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
        setState({ data: rows, loading: false, error: false });
      },
      () => setState((s) => ({ ...s, loading: false, error: true })),
    );
  }, [user]);
  return state;
}

function useDoc<T>(path: [string, string] | null): Live<T | null> {
  const { user } = useAuth();
  const [state, setState] = useState<Live<T | null>>({ data: null, loading: true, error: false });
  const key = path?.join("/");
  useEffect(() => {
    if (!user || !key) return;
    const [col, id] = key.split("/") as [string, string];
    return onSnapshot(
      doc(firebaseClient().db, col, id),
      (snap) => setState({ data: snap.exists() ? withDates<T>(snap.data()) : null, loading: false, error: false }),
      // Rules deny reads of documents that don't exist yet or aren't ours; treat as "not there".
      () => setState({ data: null, loading: false, error: true }),
    );
  }, [user, key]);
  return state;
}

export function useMeeting(id: string) {
  const live = useDoc<MeetingDoc>([COLLECTIONS.meetings, id]);
  return { ...live, data: live.data ? ({ ...live.data, id } as Meeting) : null };
}

/** Outputs exist only once the meeting is ready, so only subscribe then. */
export function useMeetingOutput(id: string, enabled: boolean) {
  return useDoc<MeetingOutputDoc>(enabled ? [COLLECTIONS.meetingOutputs, id] : null);
}

export function useTranscript(id: string, enabled: boolean) {
  return useDoc<TranscriptDoc>(enabled ? [COLLECTIONS.transcripts, id] : null);
}

export function useActionItems(meetingId: string, enabled: boolean): Live<ActionItem[]> {
  const { user } = useAuth();
  const [state, setState] = useState<Live<ActionItem[]>>({ data: [], loading: true, error: false });
  useEffect(() => {
    if (!user || !enabled) return;
    const q = query(
      collection(firebaseClient().db, COLLECTIONS.actionItems),
      where("userId", "==", user.uid),
      where("meetingId", "==", meetingId),
    );
    return onSnapshot(
      q,
      (snap) => {
        const rows = snap.docs.map((d) => ({ ...withDates<ActionItemDoc>(d.data()), id: d.id }));
        rows.sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
        setState({ data: rows, loading: false, error: false });
      },
      () => setState((s) => ({ ...s, loading: false, error: true })),
    );
  }, [user, meetingId, enabled]);
  return state;
}
