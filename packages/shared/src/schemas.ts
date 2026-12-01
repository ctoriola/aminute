/** AI output contract (spec Section 6). Both summary providers must return exactly this shape. */
import { z } from "zod";

export const MinutesOutputSchema = z.object({
  title: z.string(),
  meeting_type: z.enum(["internal", "client", "sales", "board", "interview", "training", "other"]),
  summary: z.string(), // 3 to 5 sentences
  attendees: z.array(
    z.object({
      label: z.string(), // transcript label, e.g. "Remote A"
      suggested_name: z.string().nullable(),
      confidence: z.enum(["high", "medium", "low"]),
    }),
  ),
  highlights: z.array(z.string()), // 3 to 7 items
  minutes: z.array(
    z.object({
      topic: z.string(),
      start_time: z.string(), // "hh:mm:ss"
      discussion: z.string(),
      resolutions: z.array(z.string()),
    }),
  ),
  decisions: z.array(z.object({ decision: z.string(), timestamp: z.string().nullable() })),
  action_items: z.array(
    z.object({
      task: z.string(),
      owner: z.string(), // name, label or "Unassigned"
      due_date: z.string().nullable(), // YYYY-MM-DD
      due_text: z.string().nullable(),
      priority: z.enum(["high", "medium", "low"]),
      timestamp: z.string().nullable(),
      quote: z.string().nullable(), // original wording, may be Pidgin
    }),
  ),
  open_questions: z.array(z.string()),
  next_meeting: z
    .object({
      date_text: z.string().nullable(),
      proposed_agenda: z.array(z.string()),
    })
    .nullable(),
  uncertainties: z.array(z.string()),
  language_note: z.string().nullable(),
});
export type MinutesOutput = z.infer<typeof MinutesOutputSchema>;

/** Gemini transcription output (Free mode, speaker-labelled tracks). */
export const GeminiTranscriptSchema = z.object({
  utterances: z.array(z.object({ speaker: z.string(), start: z.string(), text: z.string() })),
});
export type GeminiTranscript = z.infer<typeof GeminiTranscriptSchema>;

export const PROMPT_VERSION = "minutes-v1.1";
