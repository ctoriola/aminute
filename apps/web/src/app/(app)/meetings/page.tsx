import { MicIcon, UploadIcon } from "lucide-react";
import Link from "next/link";
import { MeetingsList } from "./MeetingsList";

export default function MeetingsPage() {
  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold tracking-[0.18em] text-lime uppercase">Your library</p>
          <h1 className="headline mt-1 text-4xl font-semibold">Meetings</h1>
        </div>
        <div className="flex gap-2">
          <Link href="/upload" className="inline-flex h-10 items-center gap-2 rounded-full border border-white/12 px-4 text-sm font-medium transition-colors hover:bg-white/5">
            <UploadIcon className="size-4" aria-hidden /> Upload
          </Link>
          <Link href="/record" className="btn-lime inline-flex h-10 items-center gap-2 rounded-full px-5 text-sm font-semibold">
            <MicIcon className="size-4" aria-hidden /> Record
          </Link>
        </div>
      </div>
      <MeetingsList />
    </section>
  );
}
