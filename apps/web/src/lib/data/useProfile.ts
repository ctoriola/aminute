"use client";

import { COLLECTIONS, type ProfileDoc } from "@aminute/shared";
import { doc, onSnapshot, Timestamp } from "firebase/firestore";
import { useEffect, useState } from "react";
import { useAuth } from "@/components/auth/AuthProvider";
import { firebaseClient } from "@/lib/firebase/client";

function toDates(data: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(data).map(([k, v]) => [k, v instanceof Timestamp ? v.toDate() : v]),
  );
}

/** Live profile of the signed-in user (read directly from Firestore; rules allow own profile only). */
export function useProfile() {
  const { user } = useAuth();
  const [profile, setProfile] = useState<ProfileDoc | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    if (!user) return;
    return onSnapshot(
      doc(firebaseClient().db, COLLECTIONS.profiles, user.uid),
      (snap) => setProfile(snap.exists() ? (toDates(snap.data()) as ProfileDoc) : null),
      () => setError(true),
    );
  }, [user]);

  return { profile, error };
}
