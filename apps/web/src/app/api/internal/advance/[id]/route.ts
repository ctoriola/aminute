import { after } from "next/server";
import { runAdvance } from "@/lib/pipeline/deps";
import { ID_PATTERN, safeEqual } from "@/lib/http/secrets";

export const maxDuration = 300;

/** Self-continuation of advance() in a fresh function run (spec 7.8 step 6). */
export async function POST(req: Request, ctx: RouteContext<"/api/internal/advance/[id]">) {
  if (!safeEqual(req.headers.get("x-internal-secret"), process.env.INTERNAL_SECRET)) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }
  const { id } = await ctx.params;
  if (!ID_PATTERN.test(id)) return Response.json({ error: "invalid_id" }, { status: 400 });
  after(() => runAdvance(id).then(() => undefined));
  return Response.json({ accepted: true }, { status: 202 });
}
