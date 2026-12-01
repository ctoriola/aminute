"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Logo } from "@/components/brand/Logo";
import { cn } from "@/lib/utils";

const NAV = [
  { href: "#how-it-works", label: "How it works" },
  { href: "#features", label: "Features" },
  { href: "#nigeria", label: "Built for Nigeria" },
  { href: "#privacy", label: "Privacy" },
  { href: "#faq", label: "FAQ" },
];

export function LandingHeader() {
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 24);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);
  return (
    <header className="fixed inset-x-0 top-0 z-50 px-3 pt-3">
      <div
        className={cn(
          "mx-auto flex h-14 max-w-6xl items-center gap-6 rounded-2xl px-4 transition-all duration-500",
          scrolled ? "border border-white/8 bg-background/70 shadow-[0_10px_40px_-10px_rgb(0_0_0/60%)] backdrop-blur-xl" : "border border-transparent",
        )}
      >
        <Link href="/" aria-label="A Minute home">
          <Logo />
        </Link>
        <nav className="hidden flex-1 justify-center gap-7 text-sm text-muted-foreground lg:flex">
          {NAV.map((n) => (
            <a key={n.href} href={n.href} className="transition-colors hover:text-foreground">
              {n.label}
            </a>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-2 lg:ml-0">
          <Link href="/login" className="hidden rounded-full px-4 py-2 text-sm text-muted-foreground transition-colors hover:text-foreground sm:block">
            Sign in
          </Link>
          <Link href="/login?next=/record" className="btn-lime rounded-full px-4 py-2 text-sm font-semibold">
            Start free
          </Link>
        </div>
      </div>
    </header>
  );
}
