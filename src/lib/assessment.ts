import type { LeadRecord } from "./types";

export function assessmentComplete(
  lead: Pick<
    LeadRecord,
    | "contactName"
    | "contactEmail"
    | "contactPhone"
    | "furnitureType"
    | "location"
    | "projectSize"
    | "schedule"
    | "plansNote"
    | "budgetRange"
    | "frontMaterial"
  >,
): boolean {
  return Boolean(
    lead.contactName?.trim() &&
      lead.contactEmail?.trim() &&
      lead.contactPhone?.trim() &&
      lead.furnitureType?.trim() &&
      lead.location?.trim() &&
      lead.projectSize?.trim() &&
      lead.schedule?.trim() &&
      lead.plansNote?.trim() &&
      lead.budgetRange?.trim() &&
      lead.frontMaterial?.trim(),
  );
}
