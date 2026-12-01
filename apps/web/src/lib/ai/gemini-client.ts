import "server-only";

import { GoogleGenAI } from "@google/genai";
import { z } from "zod";
import { ProviderError, providerErrorFromStatus, safeDetail } from "@/lib/pipeline/errors";

/** GEMINI_MODEL should be the current stable Flash model from Google AI Studio. */
export function geminiModel(): string {
  return process.env.GEMINI_MODEL?.trim() || "gemini-flash-latest";
}

/**
 * @google/genai 3 defaults to the Gemini API's "v1", where the "-latest" model aliases and
 * responseJsonSchema are not available; they are on "v1beta". GEMINI_API_VERSION can override.
 */
export function geminiApiVersion(): string {
  return process.env.GEMINI_API_VERSION?.trim() || "v1beta";
}

export function geminiClient(): GoogleGenAI {
  return new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY, apiVersion: geminiApiVersion() });
}

/** JSON Schema for Gemini's responseJsonSchema, built from a zod schema. */
export function toGeminiSchema(schema: z.ZodType): Record<string, unknown> {
  const json = z.toJSONSchema(schema, { target: "draft-7", unrepresentable: "any" }) as Record<string, unknown>;
  return stripKeys(json, ["$schema", "additionalProperties"]) as Record<string, unknown>;
}

function stripKeys(value: unknown, keys: string[]): unknown {
  if (Array.isArray(value)) return value.map((v) => stripKeys(v, keys));
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>)
        .filter(([k]) => !keys.includes(k))
        .map(([k, v]) => [k, stripKeys(v, keys)]),
    );
  }
  return value;
}

/** Maps a GenAI SDK error to a ProviderError. */
export function geminiError(err: unknown): ProviderError {
  if (err instanceof ProviderError) return err;
  const e = err as { status?: number; message?: string; name?: string };
  if (typeof e.status === "number") return providerErrorFromStatus(e.status, null, e.message);
  return new ProviderError("provider_error", undefined, `${e.name ?? "error"}: ${safeDetail(e.message)}`);
}

/** Parses model JSON text and validates it; null when invalid. */
export function parseJson<T extends z.ZodType>(text: string | undefined, schema: T): z.infer<T> | null {
  if (!text) return null;
  try {
    const parsed = schema.safeParse(JSON.parse(text));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}
