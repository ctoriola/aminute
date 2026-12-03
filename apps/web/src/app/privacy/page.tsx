import { APP_NAME } from "@aminute/shared";
import type { Metadata } from "next";
import Link from "next/link";
import { Logo } from "@/components/brand/Logo";

export const metadata: Metadata = { title: `Privacy | ${APP_NAME}` };

const contact = process.env.NEXT_PUBLIC_SUPPORT_EMAIL;

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-2">
      <h2 className="text-lg font-semibold">{title}</h2>
      <div className="space-y-2 text-muted-foreground">{children}</div>
    </section>
  );
}

export default function PrivacyPage() {
  return (
    <main className="mx-auto w-full max-w-2xl flex-1 space-y-8 px-4 py-12 leading-7">
      <div className="space-y-2">
        <Link href="/" aria-label={`${APP_NAME} home`}>
          <Logo />
        </Link>
        <h1 className="headline pt-6 text-5xl font-semibold">Privacy</h1>
        <p className="text-muted-foreground">
          {APP_NAME} records meetings you choose to record and turns them into minutes, highlights and action points.
          This page explains what is collected, where it goes and how to delete it.
        </p>
      </div>

      <Section title="What is recorded">
        <p>
          Only when you press Start in the Chrome extension, or upload a file yourself. For an online meeting, the
          extension records the audio of the browser tab and your microphone as two separate tracks. For an
          in-person meeting, it records your microphone only. The extension does not record video or your screen,
          and it does not join meetings as a bot.
        </p>
        <p>
          You are responsible for telling people you are recording and for getting their consent where it is
          required. {APP_NAME} does not notify other participants.
        </p>
      </Section>

      <Section title="What is stored">
        <ul className="list-disc space-y-1 pl-5">
          <li>Your email address, name and organisation name (if you add them) and your settings.</li>
          <li>Meeting details: title, date, duration, platform (for example Google Meet) and the site&apos;s host name only.</li>
          <li>Audio recordings, transcripts, minutes and action points.</li>
        </ul>
        <p>Everything belongs to your account. Other users cannot see it.</p>
      </Section>

      <Section title="How long it is kept">
        <p>
          Audio is deleted automatically after the period you choose in Settings (3, 7 or 30 days; 7 by default).
          Transcripts, minutes and action points are kept until you delete the meeting. Deleting a meeting removes
          its audio, transcript, minutes and action points.
        </p>
      </Section>

      <Section title="Who processes your data">
        <p>
          <span className="font-medium text-foreground">Always:</span> Google Firebase (sign-in and database),
          Backblaze B2 (audio storage), Vercel (web app hosting) and Resend (email).
        </p>
        <p>
          <span className="font-medium text-foreground">Free mode:</span> Google Gemini (speech to text with speaker
          labels, and writing the minutes) and Groq (speech to text and writing the minutes when Gemini is busy or
          unavailable).
        </p>
        <p>
          <span className="font-medium text-foreground">Pro mode:</span> AssemblyAI (speech to text) and Anthropic
          Claude (writing the minutes). These services do not use your data to train their models.
        </p>
      </Section>

      <Section title="Free mode and Google's free tier">
        <p>
          Free mode uses free services from Groq and Google. Google&apos;s free tier may use what you send to improve
          its products. Free mode is fine for your own meetings. For client or confidential meetings, use Pro mode.
        </p>
      </Section>

      <Section title="Contact">
        <p>
          {contact ? (
            <>
              Questions or deletion requests: <a className="underline underline-offset-4" href={`mailto:${contact}`}>{contact}</a>.
            </>
          ) : (
            <>Questions or deletion requests: use the developer contact on the Chrome Web Store listing.</>
          )}
        </p>
      </Section>
    </main>
  );
}
