import { getUserFromRequest } from "@/lib/auth/getUserFromRequest";
import { buildMinutesPdf, pdfFileName } from "@/lib/export/pdf";
import { preflight, withCors } from "@/lib/http/cors";
import { errorResponse } from "@/lib/http/errors";
import { attachment, loadExportData } from "@/lib/meetings/exportData";

export const OPTIONS = preflight;

/** The minutes as a PDF (P4.11). */
export async function GET(req: Request, ctx: RouteContext<"/api/meetings/[id]/pdf">) {
  try {
    const user = await getUserFromRequest(req);
    const { id } = await ctx.params;
    const data = await loadExportData(user.uid, id);
    const buffer = await buildMinutesPdf(data);
    return withCors(
      req,
      new Response(new Uint8Array(buffer), {
        headers: {
          "Content-Type": "application/pdf",
          "Content-Disposition": attachment(pdfFileName(data.title, data.date)),
          "Cache-Control": "private, no-store",
        },
      }),
    );
  } catch (err) {
    return withCors(req, errorResponse(err));
  }
}
