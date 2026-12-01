"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { api, friendlyError } from "@/lib/api/client";

export function ConfirmDialog(props: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  confirmLabel: string;
  destructive?: boolean;
  onConfirm: () => Promise<void>;
}) {
  const [busy, setBusy] = useState(false);
  return (
    <Dialog open={props.open} onOpenChange={props.onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{props.title}</DialogTitle>
          <DialogDescription>{props.description}</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" onClick={() => props.onOpenChange(false)} disabled={busy}>
            Cancel
          </Button>
          <Button
            variant={props.destructive ? "destructive" : "default"}
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                await props.onConfirm();
                props.onOpenChange(false);
              } finally {
                setBusy(false);
              }
            }}
          >
            {busy ? "Working…" : props.confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** Up to 10 addresses, separated by commas, spaces or new lines. */
export function parseEmails(text: string): string[] {
  return [...new Set(text.split(/[\s,;]+/).map((s) => s.trim().toLowerCase()).filter(Boolean))];
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function EmailDialog({ meetingId, open, onOpenChange }: { meetingId: string; open: boolean; onOpenChange: (o: boolean) => void }) {
  const [to, setTo] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const emails = parseEmails(to);
  const invalid = emails.filter((e) => !EMAIL.test(e));
  const error = invalid.length ? `Check: ${invalid.join(", ")}` : emails.length > 10 ? "Up to 10 addresses." : null;

  const send = async () => {
    setBusy(true);
    try {
      await api(`/api/meetings/${meetingId}/email`, { body: { to: emails, note: note.trim() || undefined } });
      toast.success(`Minutes sent to ${emails.length} ${emails.length === 1 ? "person" : "people"}`);
      setTo("");
      setNote("");
      onOpenChange(false);
    } catch (err) {
      toast.error(friendlyError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Email the minutes</DialogTitle>
          <DialogDescription>Up to 10 addresses. They receive the summary, highlights and action points.</DialogDescription>
        </DialogHeader>
        <div className="space-y-2">
          <Label htmlFor="email-to">To</Label>
          <Textarea id="email-to" rows={2} value={to} onChange={(e) => setTo(e.target.value)} placeholder="tunde@example.com, ngozi@example.com" />
          {error && <p className="text-sm text-destructive">{error}</p>}
        </div>
        <div className="space-y-2">
          <Label htmlFor="email-note">Note (optional)</Label>
          <Textarea id="email-note" rows={3} maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} />
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={busy}>
            Cancel
          </Button>
          <Button onClick={send} disabled={busy || !emails.length || !!error}>
            {busy ? "Sending…" : "Send"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
