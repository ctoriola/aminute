import "server-only";

import { APP_NAME } from "@aminute/shared";
import { adminDb } from "@/lib/firebase/admin";
import { HttpError } from "@/lib/http/errors";
import { emailFrom, resendClient } from "./resend";

/**
 * Emails a 6-digit sign-in code. When running against the Firebase emulators
 * without a Resend key, the code goes to the emulator-only `devOutbox`
 * collection instead (never in production, never to logs).
 */
export async function sendSignInCode(email: string, code: string, emailKey: string): Promise<void> {
  if (!process.env.RESEND_API_KEY && process.env.FIRESTORE_EMULATOR_HOST) {
    await adminDb().collection("devOutbox").doc(emailKey).set({ code, sentAt: new Date() });
    return;
  }
  const subject = `${code} is your ${APP_NAME} sign-in code`;
  const text = [
    `Your ${APP_NAME} sign-in code is ${code}`,
    "",
    "It expires in 10 minutes. If you did not ask for it, you can ignore this email.",
  ].join("\n");
  const html = `<div style="font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;max-width:480px;margin:0 auto;padding:24px;color:#0f172a">
<p style="margin:0 0 16px;font-size:16px">Your ${APP_NAME} sign-in code is</p>
<p style="margin:0 0 16px;font-size:32px;font-weight:700;letter-spacing:6px">${code}</p>
<p style="margin:0;font-size:14px;color:#475569">It expires in 10 minutes. If you did not ask for it, you can ignore this email.</p>
</div>`;
  const { error } = await resendClient().emails.send({ from: emailFrom(), to: email, subject, text, html });
  if (error) throw new HttpError(502, "email_send_failed");
}
