import { requireOwner } from "@/lib/owner-auth";
import { error, json } from "@/lib/http";
import { getSettings, saveSettings } from "@/lib/leads";
import type { QualificationSettings } from "@/lib/types";

export async function GET(request: Request) {
  const identity = await requireOwner(request);
  if (identity instanceof Response) return identity;
  return json({ settings: await getSettings() });
}

export async function PUT(request: Request) {
  const identity = await requireOwner(request);
  if (identity instanceof Response) return identity;
  const body = (await request.json().catch(() => ({}))) as Partial<QualificationSettings>;
  const current = await getSettings();
  const next: QualificationSettings = {
    budgetFloorHuf:
      body.budgetFloorHuf === null || body.budgetFloorHuf === undefined
        ? body.budgetFloorHuf === null
          ? null
          : current.budgetFloorHuf
        : Number(body.budgetFloorHuf),
    serviceArea:
      typeof body.serviceArea === "string" ? body.serviceArea.trim() || "[kitöltendő]" : current.serviceArea,
    minLeadTimeDays:
      body.minLeadTimeDays === null
        ? null
        : body.minLeadTimeDays === undefined
          ? current.minLeadTimeDays
          : Number(body.minLeadTimeDays),
    notifyEmail: typeof body.notifyEmail === "string" ? body.notifyEmail.trim() : current.notifyEmail,
    notifyWebhookUrl:
      typeof body.notifyWebhookUrl === "string"
        ? body.notifyWebhookUrl.trim()
        : current.notifyWebhookUrl,
  };
  if (next.budgetFloorHuf != null && (!Number.isFinite(next.budgetFloorHuf) || next.budgetFloorHuf < 0)) {
    return error("A költségkeret alsó határa érvénytelen.");
  }
  if (
    next.minLeadTimeDays != null &&
    (!Number.isFinite(next.minLeadTimeDays) || next.minLeadTimeDays < 0)
  ) {
    return error("A minimális átfutás érvénytelen.");
  }
  if (next.notifyWebhookUrl) {
    try {
      const url = new URL(next.notifyWebhookUrl);
      if (url.protocol !== "http:" && url.protocol !== "https:") {
        return error("A webhook csak http vagy https lehet.");
      }
    } catch {
      return error("A webhook URL érvénytelen.");
    }
  }
  return json({ settings: await saveSettings(next) });
}
