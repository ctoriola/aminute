import { Timestamp } from "firebase/firestore";

/** Converts Firestore Timestamps to Dates, deeply. */
export function withDates<T>(value: unknown): T {
  if (value instanceof Timestamp) return value.toDate() as T;
  if (Array.isArray(value)) return value.map((v) => withDates(v)) as T;
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value as Record<string, unknown>).map(([k, v]) => [k, withDates(v)])) as T;
  }
  return value as T;
}
