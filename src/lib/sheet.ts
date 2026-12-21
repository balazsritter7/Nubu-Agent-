import type { LeadRecord, ProjectSheet, UploadRecord } from "./types";
import { STATUS_LABEL } from "./types";

export function displayOrDash(value: string | null | undefined): string {
  const text = value?.trim() ?? "";
  return text === "" ? "\u2013" : text;
}

export function sheetFromLead(
  lead: LeadRecord,
  uploadCount: number,
  uploads: UploadRecord[] = [],
): ProjectSheet {
  const contactParts = [lead.contactEmail, lead.contactPhone].filter(Boolean);
  const planNames = uploads.map((item) => item.originalName);
  let plans = "\u2013";
  if (planNames.length > 0) plans = planNames.join(", ");
  else if (lead.plansNote) plans = lead.plansNote;

  return {
    status: STATUS_LABEL[lead.status],
    name: displayOrDash(lead.contactName),
    phone: displayOrDash(lead.contactPhone),
    email: displayOrDash(lead.contactEmail),
    contact: contactParts.length > 0 ? contactParts.join(", ") : "\u2013",
    furnitureType: displayOrDash(lead.furnitureType),
    location: displayOrDash(lead.location),
    projectSize: displayOrDash(lead.projectSize),
    schedule: displayOrDash(lead.schedule),
    plans: uploadCount > 0 || lead.plansNote ? plans : "\u2013",
    budgetRange: displayOrDash(lead.budgetRange),
    frontMaterial: displayOrDash(
      lead.notes && lead.frontMaterial
        ? `${lead.frontMaterial}. Megjegyzés: ${lead.notes}`
        : lead.frontMaterial,
    ),
  };
}

export function sheetSummary(sheet: ProjectSheet): string {
  return [
    `Státusz: ${sheet.status}`,
    `Név: ${sheet.name}`,
    `Telefonszám: ${sheet.phone}`,
    `E-mail cím: ${sheet.email}`,
    `Bútor típusa: ${sheet.furnitureType}`,
    `Helyszín: ${sheet.location}`,
    `Projekt mérete: ${sheet.projectSize}`,
    `Ütemezés: ${sheet.schedule}`,
    `Tervek: ${sheet.plans}`,
    `Költségkeret: ${sheet.budgetRange}`,
    `Frontanyag: ${sheet.frontMaterial}`,
  ].join("; ");
}
