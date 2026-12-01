"use client";

import type { ProfileDoc } from "@aminute/shared";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { FreeModeNotice } from "@/components/notices/FreeModeNotice";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/components/auth/AuthProvider";
import { api, friendlyError } from "@/lib/api/client";
import { useProfile } from "@/lib/data/useProfile";
import { cn } from "@/lib/utils";

const RETENTION = [3, 7, 30] as const;

type Form = {
  fullName: string;
  organisationName: string;
  emailSummaries: boolean;
  audioRetentionDays: 3 | 7 | 30;
  vocabulary: string;
  webhookUrl: string;
};

function toForm(p: ProfileDoc): Form {
  return {
    fullName: p.fullName ?? "",
    organisationName: p.organisationName ?? "",
    emailSummaries: p.emailSummaries,
    audioRetentionDays: p.audioRetentionDays,
    vocabulary: p.customVocabulary.join("\n"),
    webhookUrl: p.outgoingWebhookUrl ?? "",
  };
}

/** One word or name per line (commas also split). */
function parseVocabulary(text: string): string[] {
  return text
    .split(/[\n,]/)
    .map((s) => s.trim())
    .filter(Boolean);
}

export function SettingsForm() {
  const { profile, error } = useProfile();
  if (error) return <p className="text-sm text-destructive">Could not load your settings. Refresh to try again.</p>;
  if (!profile) return <p className="text-sm text-muted-foreground">Loading…</p>;
  return <SettingsFields profile={profile} />;
}

function SettingsFields({ profile }: { profile: ProfileDoc }) {
  const { user } = useAuth();
  const [form, setForm] = useState<Form>(() => toForm(profile));
  const [saving, setSaving] = useState(false);
  const [config, setConfig] = useState<{ proAvailable: boolean; defaultMode: "free" | "pro" } | null>(null);

  useEffect(() => {
    if (!user) return;
    api<{ proAvailable: boolean; defaultMode: "free" | "pro" }>("/api/config").then(setConfig, () => {});
  }, [user]);

  const set = <K extends keyof Form>(key: K, value: Form[K]) => setForm({ ...form, [key]: value });

  const save = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api("/api/profile", {
        method: "PATCH",
        body: {
          fullName: form.fullName.trim() || null,
          organisationName: form.organisationName.trim() || null,
          emailSummaries: form.emailSummaries,
          audioRetentionDays: form.audioRetentionDays,
          customVocabulary: parseVocabulary(form.vocabulary),
          outgoingWebhookUrl: form.webhookUrl.trim() || null,
        },
      });
      toast.success("Settings saved");
    } catch (err) {
      toast.error(friendlyError(err));
    } finally {
      setSaving(false);
    }
  };

  const regenerateSecret = async () => {
    try {
      await api("/api/profile/webhook-secret", { body: {} });
      toast.success("New webhook secret generated");
    } catch (err) {
      toast.error(friendlyError(err));
    }
  };

  return (
    <form onSubmit={save} className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>You</CardTitle>
          <CardDescription>Used as &quot;Me&quot; in transcripts and on exported minutes.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="fullName">Full name</Label>
            <Input id="fullName" value={form.fullName} maxLength={120} onChange={(e) => set("fullName", e.target.value)} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="organisationName">Organisation name</Label>
            <Input
              id="organisationName"
              value={form.organisationName}
              maxLength={160}
              onChange={(e) => set("organisationName", e.target.value)}
            />
          </div>
          <p className="text-sm text-muted-foreground sm:col-span-2">Signed in as {profile.email}</p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Minutes and recordings</CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="flex items-center justify-between gap-4">
            <div>
              <Label htmlFor="emailSummaries">Email me the minutes</Label>
              <p className="text-sm text-muted-foreground">Sent when each meeting is ready.</p>
            </div>
            <Switch
              id="emailSummaries"
              checked={form.emailSummaries}
              onCheckedChange={(checked: boolean) => set("emailSummaries", checked)}
            />
          </div>
          <div className="space-y-2">
            <Label>Keep audio for</Label>
            <div className="flex gap-2" role="radiogroup" aria-label="Keep audio for">
              {RETENTION.map((days) => (
                <button
                  key={days}
                  type="button"
                  role="radio"
                  aria-checked={form.audioRetentionDays === days}
                  onClick={() => set("audioRetentionDays", days)}
                  className={cn(
                    "rounded-md border px-3 py-1.5 text-sm",
                    form.audioRetentionDays === days ? "border-primary bg-primary text-primary-foreground" : "hover:bg-muted",
                  )}
                >
                  {days} days
                </button>
              ))}
            </div>
            <p className="text-sm text-muted-foreground">
              Audio is deleted after this; minutes and transcripts are kept until you delete the meeting.
            </p>
          </div>
          <div className="space-y-2">
            <Label htmlFor="vocabulary">Custom vocabulary</Label>
            <Textarea
              id="vocabulary"
              rows={4}
              placeholder={"One per line, for example:\nMANDEXA\nAdaeze Okonkwo"}
              value={form.vocabulary}
              onChange={(e) => set("vocabulary", e.target.value)}
            />
            <p className="text-sm text-muted-foreground">
              Names and terms that often come up. They help transcription spell them correctly.
            </p>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Outgoing webhook</CardTitle>
          <CardDescription>
            When a meeting is ready, A Minute posts the minutes and action points to this URL (for n8n, Make or
            Zapier), signed with HMAC-SHA256.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="webhookUrl">Webhook URL</Label>
            <Input
              id="webhookUrl"
              type="url"
              placeholder="https://"
              value={form.webhookUrl}
              onChange={(e) => set("webhookUrl", e.target.value)}
            />
          </div>
          {profile.outgoingWebhookSecret && (
            <div className="space-y-2">
              <Label htmlFor="webhookSecret">Signing secret</Label>
              <div className="flex gap-2">
                <Input id="webhookSecret" readOnly value={profile.outgoingWebhookSecret} className="font-mono text-xs" />
                <Button type="button" variant="outline" onClick={regenerateSecret}>
                  Regenerate
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Processing mode</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4 text-sm">
          <div className="flex flex-wrap items-center gap-2">
            <span>Default mode:</span>
            <Badge variant="secondary">{config ? (config.defaultMode === "pro" ? "Pro" : "Free") : "…"}</Badge>
            <span className="text-muted-foreground">
              {config
                ? config.proAvailable
                  ? "Pro is available. You can choose it per meeting."
                  : "Pro is not set up on this server."
                : ""}
            </span>
          </div>
          <FreeModeNotice />
        </CardContent>
      </Card>

      <div className="flex justify-end">
        <Button type="submit" disabled={saving}>
          {saving ? "Saving…" : "Save settings"}
        </Button>
      </div>
    </form>
  );
}
