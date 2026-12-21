import { assertLeadAccess } from "@/lib/conversation";
import { requireOwner } from "@/lib/owner-auth";
import { bearerToken, error, json } from "@/lib/http";
import {
  approveQuote,
  bookConsultation,
  journeyPayload,
  saveQuote,
  setFollowupActive,
  setJourneyPhase,
  type JourneyChecklist,
  type JourneyPhase,
} from "@/lib/journey";
import type { QuoteLine } from "@/lib/pricing";
import { allowRequest, clientKey } from "@/lib/rate-limit";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  if (!(await assertLeadAccess(id, bearerToken(request)))) {
    return error("Nincs jogosultság ehhez a beszélgetéshez.", 401);
  }
  const payload = await journeyPayload(id);
  if (!payload) return error("A lead nem található.", 404);
  return json(payload);
}

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  if (!allowRequest(`journey:${clientKey(request)}`, 60)) {
    return error("Túl sok kérés érkezett. Kérem, várjon egy percet.", 429);
  }
  const { id } = await context.params;
  if (!(await assertLeadAccess(id, bearerToken(request)))) {
    return error("Nincs jogosultság ehhez a beszélgetéshez.", 401);
  }
  const body = (await request.json().catch(() => ({}))) as {
    action?: string;
    phase?: number;
    lines?: Array<Partial<QuoteLine>>;
    checklist?: Partial<JourneyChecklist>;
    stepId?: string;
    active?: boolean;
    date?: string;
    time?: string;
  };
  try {
    if (body.action === "phase") {
      const phase = body.phase;
      if (phase !== 1 && phase !== 2 && phase !== 3 && phase !== 4) {
        return error("Ismeretlen lépés.");
      }
      await setJourneyPhase(id, phase as JourneyPhase);
    } else if (body.action === "saveQuote") {
      await saveQuote(id, { lines: body.lines, checklist: body.checklist });
    } else if (body.action === "approveQuote") {
      const owner = await requireOwner(request);
      if (owner instanceof Response) {
        return error("Nincs jogosultság az ajánlat jóváhagyásához.", 401);
      }
      await approveQuote(id, {
        dimensions: Boolean(body.checklist?.dimensions),
        materials: Boolean(body.checklist?.materials),
        deadline: Boolean(body.checklist?.deadline),
      });
    } else if (body.action === "followup") {
      await setFollowupActive(id, body.stepId ?? "", Boolean(body.active));
    } else if (body.action === "book") {
      await bookConsultation(id, body.date ?? "", body.time ?? "");
    } else {
      return error("Ismeretlen művelet.");
    }
  } catch (err) {
    return error(err instanceof Error ? err.message : "A művelet sikertelen.");
  }
  const payload = await journeyPayload(id);
  if (!payload) return error("A lead nem található.", 404);
  return json(payload);
}
