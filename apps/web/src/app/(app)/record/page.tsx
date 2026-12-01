import { Recorder } from "./Recorder";

export default function RecordPage() {
  return (
    <section className="mx-auto max-w-2xl space-y-4">
      <div className="space-y-1">
        <p className="text-[11px] font-semibold tracking-[0.18em] text-lime uppercase">New meeting</p>
        <h1 className="headline text-4xl font-semibold">Record a meeting</h1>
        <p className="text-sm text-muted-foreground">Record here, then get the minutes by email and on the meeting page.</p>
      </div>
      <Recorder />
    </section>
  );
}
