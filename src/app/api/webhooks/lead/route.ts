import { error, json, readPayload } from "@/lib/http";
import { allowRequest, clientKey } from "@/lib/rate-limit";
import { sheetFromLead } from "@/lib/sheet";
import { listUploads } from "@/lib/leads";
import { ingestWebhookLead, webhookAuthorized } from "@/lib/webhook";

export async function POST(request: Request) {
  if (!allowRequest(`webhook:${clientKey(request)}`, 60)) {
    return error("Túl sok kérés érkezett.", 429);
  }
  if (!webhookAuthorized(request)) {
    return error("Érvénytelen webhook token.", 401);
  }
  const payload = await readPayload(request);
  const { lead, accessToken } = await ingestWebhookLead(
    payload,
    process.env.CURSOR_APP_ID ? "hosted" : "local",
  );
  const uploads = await listUploads(lead.id);
  return json(
    {
      id: lead.id,
      status: lead.status,
      qualified: lead.qualified,
      sheet: sheetFromLead(lead, uploads.length, uploads),
      accessToken,
    },
    201,
  );
}
