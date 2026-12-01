import { getUserFromRequest } from "@/lib/auth/getUserFromRequest";
import { buildMinutesDocx, docxFileName } from "@/lib/export/docx";
import { preflight, withCors } from "@/lib/http/cors";
import { errorResponse } from "@/lib/http/errors";
import { attachment, loadExportData } from "@/lib/meetings/exportData";

export const OPTIONS = preflight;

/** The whole meeting record as a Word document. Works from a plain link with the session cookie. */
export async function GET(req: Request, ctx: RouteContext<"/api/meetings/[id]/docx">) {
  try {
    const user = await getUserFromRequest(req);
    const { id } = await ctx.params;
    const data = await loadExportData(user.uid, id);
    const buffer = await buildMinutesDocx(data);
    return withCors(
      req,
      new Response(new Uint8Array(buffer), {
        headers: {
          "Content-Type": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
          "Content-Disposition": attachment(docxFileName(data.title, data.date)),
          "Cache-Control": "private, no-store",
        },
      }),
    );
  } catch (err) {
    return withCors(req, errorResponse(err));
  }
}
