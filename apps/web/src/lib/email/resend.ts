import "server-only";

import { Resend } from "resend";
import { HttpError } from "@/lib/http/errors";

let client: Resend | null = null;

export function resendClient(): Resend {
  const key = process.env.RESEND_API_KEY;
  if (!key) throw new HttpError(503, "email_not_configured");
  client ??= new Resend(key);
  return client;
}

export function emailFrom(): string {
  return process.env.EMAIL_FROM || "A Minute <onboarding@resend.dev>";
}
