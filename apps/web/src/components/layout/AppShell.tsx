"use client";

import { MenuIcon } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Suspense, useEffect, type ReactNode } from "react";
import { useAuth } from "@/components/auth/AuthProvider";
import { Logo } from "@/components/brand/Logo";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";

const NAV = [
  { href: "/meetings", label: "Meetings" },
  { href: "/record", label: "Record" },
  { href: "/upload", label: "Upload" },
  { href: "/settings", label: "Settings" },
];

/** Sends signed-out users to /login (reads the URL, so it sits inside Suspense). */
function SignedOutRedirect() {
  const { user, ready } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  useEffect(() => {
    if (ready && !user) router.replace(`/login?next=${encodeURIComponent(pathname)}`);
  }, [ready, user, router, pathname]);
  return null;
}

function NavLinks() {
  const pathname = usePathname();
  return (
    <>
      {NAV.map((item) => (
        <Link
          key={item.href}
          href={item.href}
          className={cn(
            "rounded-full px-3.5 py-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground",
            pathname.startsWith(item.href) && "bg-white/8 text-foreground ring-1 ring-white/10",
          )}
        >
          {item.label}
        </Link>
      ))}
    </>
  );
}

/** Header with navigation; sends signed-out users to /login. */
export function AppShell({ children }: { children: ReactNode }) {
  const { signOut } = useAuth();
  const router = useRouter();

  const handleSignOut = async () => {
    await signOut();
    router.replace("/login");
  };

  return (
    <div className="flex min-h-full flex-1 flex-col overflow-x-clip">
      <Suspense fallback={null}>
        <SignedOutRedirect />
      </Suspense>
      <header className="sticky top-0 z-20 border-b border-white/6 bg-background/70 backdrop-blur-xl">
        <div className="mx-auto flex h-16 w-full max-w-5xl items-center gap-6 px-4">
          <Link href="/meetings" aria-label="A Minute meetings">
            <Logo />
          </Link>
          <nav className="hidden flex-1 items-center gap-1 sm:flex">
            <Suspense fallback={null}>
              <NavLinks />
            </Suspense>
          </nav>
          <div className="ml-auto hidden sm:block">
            <Button variant="ghost" size="sm" onClick={handleSignOut}>
              Sign out
            </Button>
          </div>
          <div className="ml-auto sm:hidden">
            <DropdownMenu>
              <DropdownMenuTrigger render={<Button variant="ghost" size="icon" aria-label="Menu" />}>
                <MenuIcon />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                {NAV.map((item) => (
                  <DropdownMenuItem key={item.href} onClick={() => router.push(item.href)}>
                    {item.label}
                  </DropdownMenuItem>
                ))}
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={handleSignOut}>Sign out</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </header>
      {/* Pages always render; each waits for useAuth().user before loading data. */}
      <main className="relative mx-auto w-full max-w-5xl flex-1 px-4 py-8">
        <div className="lime-glow pointer-events-none absolute -top-40 left-1/2 -z-10 size-[520px] -translate-x-1/2 opacity-40" aria-hidden />
        <div className="animate-rise">{children}</div>
      </main>
    </div>
  );
}
