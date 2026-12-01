"use client";

import { onIdTokenChanged, signOut as fbSignOut, type User } from "firebase/auth";
import { createContext, use, useEffect, useMemo, useState, type ReactNode } from "react";
import { firebaseClient } from "@/lib/firebase/client";

type AuthState = {
  user: User | null;
  /** False until Firebase has restored (or ruled out) a signed-in user. */
  ready: boolean;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const { auth } = firebaseClient();
    return onIdTokenChanged(auth, (u) => {
      setUser(u);
      setReady(true);
    });
  }, []);

  const value = useMemo<AuthState>(
    () => ({
      user,
      ready,
      signOut: async () => {
        await fetch("/api/auth/signout", { method: "POST" });
        await fbSignOut(firebaseClient().auth);
      },
    }),
    [user, ready],
  );

  return <AuthContext value={value}>{children}</AuthContext>;
}

export function useAuth(): AuthState {
  const ctx = use(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
