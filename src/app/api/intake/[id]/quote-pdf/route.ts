import { assessmentComplete } from "@/lib/assessment";
import { assertLeadAccess } from "@/lib/conversation";
import { bearerToken, error } from "@/lib/http";
import { ensureJourney } from "@/lib/journey";
import { getLead, listUploads } from "@/lib/leads";
import { buildQuotePdf, quotePdfFilename } from "@/lib/quote-pdf";
import { allowRequest, clientKey } from "@/lib/rate-limit";
import { sheetFromLead } from "@/lib/sheet";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  if (!allowRequest(`quote-pdf:${clientKey(request)}`, 30)) {
    return error("Túl sok kérés érkezett. Kérem, várjon egy percet.", 429);
  }
  const { id } = await context.params;
  if (!(await assertLeadAccess(id, bearerToken(request)))) {
    return error("Nincs jogosultság ehhez a beszélgetéshez.", 401);
  }
  const lead = await getLead(id);
  if (!lead) return error("A lead nem található.", 404);
  if (!assessmentComplete(lead)) {
    return error("Az árajánlat letöltéséhez előbb fejezze be az előminősítést.");
  }
  const [journey, uploads] = await Promise.all([ensureJourney(lead), listUploads(id)]);
  const sheet = sheetFromLead(lead, uploads.length, uploads);
  const pdf = await buildQuotePdf({
    sheet,
    lines: journey.lines,
    booking: journey.booking,
    furnitureType: lead.furnitureType,
    projectSize: lead.projectSize,
    frontMaterial: lead.frontMaterial,
  });
  const filename = quotePdfFilename(sheet.name);
  return new Response(new Uint8Array(pdf), {
    headers: {
      "content-type": "application/pdf",
      "content-disposition": `attachment; filename="${filename}"`,
      "cache-control": "private, no-store",
    },
  });
}
