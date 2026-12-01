import { z } from "zod";

/** An error with an HTTP status and a stable code. Never put user content in it. */
export class HttpError extends Error {
  constructor(
    public status: number,
    public code: string,
    public retryAfterSeconds?: number,
  ) {
    super(code);
  }
}

export function errorResponse(err: unknown, headers?: HeadersInit): Response {
  if (err instanceof HttpError) {
    const h = new Headers(headers);
    if (err.retryAfterSeconds) h.set("Retry-After", String(err.retryAfterSeconds));
    return Response.json({ error: err.code }, { status: err.status, headers: h });
  }
  // Name and a short message only: never request bodies, tokens or URLs with signatures.
  const message = ((err as Error)?.message ?? "").replace(/https?:\/\/\S+/g, "<url>").slice(0, 120);
  console.error(JSON.stringify({ step: "api", code: "internal_error", name: (err as Error)?.name, message }));
  return Response.json({ error: "internal_error" }, { status: 500, headers });
}

/** Parses and validates a JSON body with zod; 400 on bad input. */
export async function parseBody<T extends z.ZodType>(req: Request, schema: T): Promise<z.infer<T>> {
  let json: unknown;
  try {
    json = await req.json();
  } catch {
    throw new HttpError(400, "invalid_json");
  }
  const parsed = schema.safeParse(json);
  if (!parsed.success) throw new HttpError(400, "invalid_body");
  return parsed.data;
}
