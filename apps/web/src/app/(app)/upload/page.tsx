import { UploadForm } from "./UploadForm";

export default function UploadPage() {
  return (
    <section className="mx-auto max-w-2xl space-y-4">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">Upload a recording</h1>
        <p className="text-sm text-muted-foreground">
          For example a phone recording of an in-person meeting. You&apos;ll get the minutes by email and here.
        </p>
      </div>
      <UploadForm />
    </section>
  );
}
