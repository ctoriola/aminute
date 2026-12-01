import { UploadForm } from "./UploadForm";

export default function UploadPage() {
  return (
    <section className="mx-auto max-w-2xl space-y-4">
      <div className="space-y-1">
        <p className="text-[11px] font-semibold tracking-[0.18em] text-lime uppercase">Already recorded?</p>
        <h1 className="headline text-4xl font-semibold">Upload a recording</h1>
        <p className="text-sm text-muted-foreground">
          For example a phone recording of an in-person meeting. You&apos;ll get the minutes by email and here.
        </p>
      </div>
      <UploadForm />
    </section>
  );
}
