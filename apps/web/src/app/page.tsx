import { APP_NAME } from "@aminute/shared";

export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col justify-center gap-4 px-4 py-24">
      <h1 className="text-4xl font-semibold tracking-tight">{APP_NAME}</h1>
      <p className="max-w-prose text-lg text-zinc-600 dark:text-zinc-400">
        Record online and in-person meetings, then get minutes, highlights and
        action points.
      </p>
    </main>
  );
}
