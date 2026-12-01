/** Section 13: Free mode data note (also shown at first run in the extension). */
export function FreeModeNotice() {
  return (
    <div className="space-y-2 rounded-lg border bg-muted/40 p-4 text-sm">
      <p className="font-medium">About Free mode</p>
      <p className="text-muted-foreground">
        Free mode uses free services from Groq and Google. Google&apos;s free tier may use what you send to
        improve its products. Free mode is fine for your own meetings. For client or confidential meetings, use
        Pro mode, which does not use your data for training.
      </p>
    </div>
  );
}
