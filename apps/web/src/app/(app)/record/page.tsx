import { Recorder } from "./Recorder";

export default function RecordPage() {
  return (
    <section className="mx-auto max-w-2xl space-y-4">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">Record a meeting</h1>
        <p className="text-sm text-muted-foreground">Record here, then get the minutes by email and on the meeting page.</p>
      </div>
      <Recorder />
    </section>
  );
}
