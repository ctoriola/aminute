import { SettingsForm } from "./SettingsForm";

export default function SettingsPage() {
  return (
    <section className="mx-auto max-w-2xl space-y-6">
      <div className="space-y-1">
        <p className="text-[11px] font-semibold tracking-[0.18em] text-lime uppercase">Your account</p>
        <h1 className="headline text-4xl font-semibold">Settings</h1>
      </div>
      <SettingsForm />
    </section>
  );
}
