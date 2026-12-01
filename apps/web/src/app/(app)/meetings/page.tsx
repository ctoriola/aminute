import Link from "next/link";

// The meetings list arrives in Phase 4 (P4.1).
export default function MeetingsPage() {
  return (
    <section className="space-y-2">
      <h1 className="text-2xl font-semibold tracking-tight">Meetings</h1>
      <p className="text-sm text-muted-foreground">
        No meetings yet. Record one with the Chrome extension, or{" "}
        <Link href="/upload" className="underline underline-offset-4">
          upload a recording
        </Link>
        .
      </p>
    </section>
  );
}
