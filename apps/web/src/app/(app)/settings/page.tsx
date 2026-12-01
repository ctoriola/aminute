import { SettingsForm } from "./SettingsForm";

export default function SettingsPage() {
  return (
    <section className="mx-auto max-w-2xl space-y-6">
      <h1 className="text-2xl font-semibold tracking-tight">Settings</h1>
      <SettingsForm />
    </section>
  );
}
