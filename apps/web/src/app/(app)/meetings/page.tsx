import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { MeetingsList } from "./MeetingsList";

export default function MeetingsPage() {
  return (
    <section className="space-y-4">
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold tracking-tight">Meetings</h1>
        <div className="flex gap-2">
          <Link href="/upload" className={buttonVariants({ variant: "outline", size: "sm" })}>
            Upload
          </Link>
          <Link href="/record" className={buttonVariants({ size: "sm" })}>
            Record
          </Link>
        </div>
      </div>
      <MeetingsList />
    </section>
  );
}
