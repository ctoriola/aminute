"use client";

import { APP_NAME } from "@aminute/shared";
import { signInWithCustomToken } from "firebase/auth";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { useAuth } from "@/components/auth/AuthProvider";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp";
import { Label } from "@/components/ui/label";
import { api, friendlyError } from "@/lib/api/client";
import { firebaseClient } from "@/lib/firebase/client";

/** Only same-site paths, so the next parameter can't send people elsewhere. */
function safeNext(next: string | null): string {
  return next && next.startsWith("/") && !next.startsWith("//") ? next : "/meetings";
}

async function startSession(idToken: string) {
  const res = await fetch("/api/auth/session", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ idToken }),
  });
  if (!res.ok) throw new Error("session_failed");
}

export function LoginForm() {
  const router = useRouter();
  const next = safeNext(useSearchParams().get("next"));
  const { user, ready } = useAuth();
  const [step, setStep] = useState<"email" | "code">("email");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Already signed in (for example the session cookie expired): refresh the cookie and continue.
  useEffect(() => {
    if (!ready || !user || busy) return;
    (async () => {
      try {
        await startSession(await user.getIdToken(true));
        router.replace(next);
      } catch {
        await firebaseClient().auth.signOut();
      }
    })();
  }, [ready, user, busy, next, router]);

  const sendCode = async (e?: FormEvent) => {
    e?.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await api("/api/auth/send-code", { body: { email } });
      setStep("code");
      setCode("");
    } catch (err) {
      setError(friendlyError(err));
    } finally {
      setBusy(false);
    }
  };

  const verify = async (value = code) => {
    if (value.length !== 6) return;
    setBusy(true);
    setError(null);
    try {
      const { customToken } = await api<{ customToken: string }>("/api/auth/verify-code", {
        body: { email, code: value },
      });
      const cred = await signInWithCustomToken(firebaseClient().auth, customToken);
      await startSession(await cred.user.getIdToken());
      router.replace(next);
    } catch (err) {
      setError(friendlyError(err));
      setBusy(false);
    }
  };

  return (
    <Card className="surface bg-card/80 shadow-[0_30px_80px_-30px_rgb(0_0_0/80%)] backdrop-blur-xl">
      <CardHeader>
        <CardTitle className="text-xl tracking-[-0.03em]">Sign in to {APP_NAME}</CardTitle>
        <CardDescription>
          {step === "email"
            ? "We'll email you a 6-digit code. No password needed."
            : `Enter the 6-digit code we sent to ${email}.`}
        </CardDescription>
      </CardHeader>
      <CardContent>
        {step === "email" ? (
          <form onSubmit={sendCode} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
            {error && <p className="text-sm text-destructive">{error}</p>}
            <Button type="submit" className="btn-lime h-10 w-full rounded-full" disabled={busy || !email}>
              {busy ? "Sending…" : "Email me a code"}
            </Button>
          </form>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void verify();
            }}
            className="space-y-4"
          >
            <InputOTP
              maxLength={6}
              value={code}
              onChange={setCode}
              onComplete={(v: string) => void verify(v)}
              autoFocus
              inputMode="numeric"
              pattern="^[0-9]*$"
              aria-label="Sign-in code"
            >
              <InputOTPGroup>
                {[0, 1, 2, 3, 4, 5].map((i) => (
                  <InputOTPSlot key={i} index={i} />
                ))}
              </InputOTPGroup>
            </InputOTP>
            {error && <p className="text-sm text-destructive">{error}</p>}
            <Button type="submit" className="btn-lime h-10 w-full rounded-full" disabled={busy || code.length !== 6}>
              {busy ? "Signing in…" : "Sign in"}
            </Button>
            <div className="flex justify-between text-sm">
              <button type="button" className="text-muted-foreground underline-offset-4 hover:underline" onClick={() => setStep("email")}>
                Use another email
              </button>
              <button
                type="button"
                className="text-muted-foreground underline-offset-4 hover:underline"
                onClick={() => void sendCode()}
                disabled={busy}
              >
                Send a new code
              </button>
            </div>
          </form>
        )}
      </CardContent>
    </Card>
  );
}
