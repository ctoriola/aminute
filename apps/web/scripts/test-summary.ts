/**
 * Runs a fixture transcript through a summary provider and prints the minutes.
 *   GEMINI_API_KEY=... pnpm --filter web test:summary --provider gemini [fixture]
 * fixture defaults to 01-project-meeting. Compare the output with fixtures/transcripts/<name>.expected.md.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { buildSummaryUserMessage, SUMMARY_SYSTEM_PROMPT } from "../src/lib/ai/prompt";
import { createGeminiSummariser } from "../src/lib/ai/gemini";

const args = process.argv.slice(2);
const provider = args[args.indexOf("--provider") + 1] ?? "gemini";
const name = args.find((a) => !a.startsWith("--") && a !== provider) ?? "01-project-meeting";
const transcript = readFileSync(resolve(__dirname, `../../../fixtures/transcripts/${name}.txt`), "utf8").trim();

const contexts: Record<string, Parameters<typeof buildSummaryUserMessage>[0]> = {
  "01-project-meeting": {
    title: "Lekki store launch", date: new Date("2026-12-01T09:00:00Z"), mode: "online", platform: "google_meet",
    recordedBy: "Charles", organisation: null, speakerMap: { Me: "Charles" }, transcript,
  },
  "02-pidgin-business-meeting": {
    title: "Monthly shop meeting", date: new Date("2026-12-01T13:00:00Z"), mode: "in_person", platform: null,
    recordedBy: null, organisation: null, speakerMap: {}, transcript,
  },
};

async function main() {
  if (provider !== "gemini") throw new Error("Only --provider gemini until Pro mode (P3.18).");
  const ctx = contexts[name];
  if (!ctx) throw new Error(`Unknown fixture ${name}`);
  const started = Date.now();
  const res = await createGeminiSummariser().summarise({ system: SUMMARY_SYSTEM_PROMPT, user: buildSummaryUserMessage(ctx) });
  console.log(JSON.stringify(res.output, null, 2));
  console.error(`model=${res.model} in=${res.inputTokens} out=${res.outputTokens} ms=${Date.now() - started}`);
}

main().catch((err) => {
  console.error("failed:", (err as Error).message);
  process.exit(1);
});
