import { requireOwner, environmentFromIdentity } from "@/lib/owner-auth";
import { error, json } from "@/lib/http";
import {
  getLead,
  insertLead,
  listLeads,
  logActivity,
  updateLeadFields,
} from "@/lib/leads";
import { hashToken, newAccessToken, newId } from "@/lib/ids";
import { LEAD_STATUSES, type LeadStatus } from "@/lib/types";
import { INBOUND_CHAT_NOTE } from "@/lib/copy";

export async function GET(request: Request) {
  const identity = await requireOwner(request);
  if (identity instanceof Response) return identity;
  const url = new URL(request.url);
  const leads = await listLeads({
    q: url.searchParams.get("q") ?? undefined,
    status: url.searchParams.get("status") ?? undefined,
  });
  return json({ leads, viewer: identity.name || identity.email });
}

export async function POST(request: Request) {
  const identity = await requireOwner(request);
  if (identity instanceof Response) return identity;
  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const id = newId("lead");
  const lead = await insertLead({
    id,
    accessTokenHash: hashToken(newAccessToken()),
    source: typeof body.source === "string" ? body.source : "owner",
    environment: environmentFromIdentity(identity.stage),
    status: "waiting",
    inboundNote: INBOUND_CHAT_NOTE,
  });
  await logActivity(id, "owner_create", "A tulajdonos új leadet rögzített.", {
    viewer: identity.sub,
  });
  return json({ lead: await getLead(lead.id) }, 201);
}

export async function PATCH(request: Request) {
  const identity = await requireOwner(request);
  if (identity instanceof Response) return identity;
  const body = (await request.json().catch(() => ({}))) as {
    id?: string;
    status?: string;
  };
  if (!body.id) return error("Hiányzik a lead azonosítója.");
  if (!body.status || !LEAD_STATUSES.includes(body.status as LeadStatus)) {
    return error("Érvénytelen státusz.");
  }
  const existing = await getLead(body.id);
  if (!existing) return error("A lead nem található.", 404);
  const lead = await updateLeadFields(body.id, { status: body.status as LeadStatus });
  await logActivity(body.id, "status", "A lead státusza módosult.", {
    status: body.status,
    viewer: identity.sub,
  });
  return json({ lead });
}
