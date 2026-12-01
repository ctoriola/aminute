import { APP_NAME } from "@aminute/shared";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";

export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col justify-center gap-4 px-4 py-24">
      <h1 className="text-4xl font-semibold tracking-tight">{APP_NAME}</h1>
      <p className="max-w-prose text-lg text-muted-foreground">
        Record online and in-person meetings, then get minutes, highlights and action points.
      </p>
      <div className="flex gap-3">
        <Link href="/login" className={buttonVariants({ size: "lg" })}>
          Sign in
        </Link>
        <Link href="/privacy" className={buttonVariants({ size: "lg", variant: "ghost" })}>
          Privacy
        </Link>
      </div>
    </main>
  );
}
