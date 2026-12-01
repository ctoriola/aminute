import Link from "next/link";
import { Suspense } from "react";
import { Logo } from "@/components/brand/Logo";
import { LoginForm } from "./LoginForm";

export default function LoginPage() {
  return (
    <main className="relative isolate flex flex-1 flex-col items-center justify-center overflow-hidden px-4 py-16">
      <div className="grid-fade pointer-events-none absolute inset-0 -z-10" aria-hidden />
      <div className="lime-glow pointer-events-none absolute top-1/2 left-1/2 -z-10 size-[620px] -translate-x-1/2 -translate-y-1/2 animate-glow opacity-45" aria-hidden />
      <Link href="/" className="animate-rise mb-8" aria-label="A Minute home">
        <Logo />
      </Link>
      <div className="animate-rise w-full max-w-sm" style={{ animationDelay: "120ms" }}>
        <Suspense>
          <LoginForm />
        </Suspense>
      </div>
      <p className="animate-rise mt-6 text-center text-xs text-muted-foreground" style={{ animationDelay: "240ms" }}>
        No password. We email you a 6-digit code. ·{" "}
        <Link href="/privacy" className="underline underline-offset-4 hover:text-foreground">
          Privacy
        </Link>
      </p>
    </main>
  );
}
