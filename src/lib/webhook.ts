import { timingSafeEqual } from "node:crypto";
import { INBOUND_FORM_NOTE } from "./copy";
import { extractEmail, extractPhone, normalizeFurnitureType } from "./extract";
import {
  validateBudget,
  validateEmail,
  validateFront,
  validateFurniture,
  validateLocation,
  validateName,
  validatePhone,
  validateSchedule,
  validateSize,
} from "./validate";
import { hashToken, newAccessToken, newId } from "./ids";
import {
  addMessage,
  getSettings,
  insertLead,
  logActivity,
  rescoreLead,
  updateLeadFields,
} from "./leads";
import { dispatchQualifiedNotification } from "./notify";
import { parseBudgetHuf } from "./qualification";
import type { LeadRecord } from "./types";

export type InboundLeadPayload = Record<string, unknown>;

function pick(payload: InboundLeadPayload, keys: string[]): string {
  for (const key of keys) {
    const value = payload[key];
    if (typeof value === "string" && value.trim()) return value.trim();
    if (typeof value === "number") return String(value);
  }
  return "";
}

export function normalizeInbound(payload: InboundLeadPayload) {
  const name = pick(payload, ["name", "nev", "név", "contactName", "fullName", "your-name"]);
  const email = pick(payload, ["email", "e-mail", "contactEmail", "your-email"]);
  const phone = pick(payload, ["phone", "telefon", "tel", "contactPhone", "your-phone"]);
  const furniture = pick(payload, [
    "furnitureType",
    "butor",
    "bútor",
    "bútortípus",
    "butortipus",
    "project",
  ]);
  const location = pick(payload, ["location", "helyszin", "helyszín", "city", "varos"]);
  const size = pick(payload, ["projectSize", "meret", "méret", "size", "dimensions"]);
  const schedule = pick(payload, ["schedule", "hatarido", "határidő", "deadline", "utemezes"]);
  const budget = pick(payload, ["budgetRange", "koltsegkeret", "költségkeret", "budget"]);
  const front = pick(payload, [
    "frontMaterial",
    "frontanyag",
    "anyag",
    "anyagvalasztas",
    "material",
  ]);
  const notes = pick(payload, ["notes", "message", "uzenet", "üzenet", "megjegyzes"]);
  const source = pick(payload, ["source", "forras"]) || "webhook";
  return {
    name,
    email: email || extractEmail(notes) || "",
    phone: phone || extractPhone(notes) || "",
    furniture,
    location,
    size,
    schedule,
    budget,
    front,
    notes,
    source,
  };
}

export async function ingestWebhookLead(
  payload: InboundLeadPayload,
  environment: string,
): Promise<{ lead: LeadRecord; accessToken: string }> {
  const data = normalizeInbound(payload);
  const id = newId("lead");
  const accessToken = newAccessToken();
  await insertLead({
    id,
    accessTokenHash: hashToken(accessToken),
    source: data.source,
    environment,
    status: "qualifying",
    inboundNote: INBOUND_FORM_NOTE,
  });

  const name = validateName(data.name);
  const email = validateEmail(data.email);
  const phone = validatePhone(data.phone);
  const furniture = data.furniture ? validateFurniture(data.furniture) : null;
  const location = data.location ? validateLocation(data.location) : null;
  const size = data.size ? validateSize(data.size) : null;
  const schedule = data.schedule ? validateSchedule(data.schedule) : null;
  const budgetRange = data.budget ? validateBudget(data.budget) : null;
  const front = data.front ? validateFront(data.front) : null;
  const budget = budgetRange ? parseBudgetHuf(budgetRange) : { min: null, max: null };
  await updateLeadFields(id, {
    contactName: name,
    contactEmail: email,
    contactPhone: phone,
    furnitureType: furniture ? normalizeFurnitureType(furniture) : null,
    location,
    projectSize: size,
    schedule,
    budgetRange,
    budgetMinHuf: budget.min,
    budgetMaxHuf: budget.max,
    frontMaterial: front,
    notes: data.notes || null,
    currentStep: 0,
    status: "qualifying",
  });

  await addMessage(id, "system", INBOUND_FORM_NOTE);
  if (data.notes) await addMessage(id, "user", data.notes);
  await logActivity(id, "webhook", "Bejövő lead érkezett a webhookon.", {
    source: data.source,
  });

  let lead = await rescoreLead(id);
  const completeEnough = Boolean(
    lead.contactName &&
      lead.contactEmail &&
      lead.contactPhone &&
      lead.furnitureType &&
      lead.location &&
      lead.projectSize &&
      lead.schedule &&
      lead.budgetRange &&
      lead.frontMaterial,
  );
  if (completeEnough) {
    lead = await updateLeadFields(id, { currentStep: 10 });
    lead = await rescoreLead(id);
  }
  if (lead.qualified) {
    const settings = await getSettings();
    await dispatchQualifiedNotification(lead, settings);
    lead = await updateLeadFields(id, { status: "notified" });
  }
  return { lead, accessToken };
}

function tokensMatch(actual: string, expected: string): boolean {
  const left = Buffer.from(actual);
  const right = Buffer.from(expected);
  if (left.length !== right.length) return false;
  return timingSafeEqual(left, right);
}

export function webhookAuthorized(request: Request): boolean {
  const expected = process.env.NUBUT_WEBHOOK_TOKEN?.trim() ?? "";
  if (!expected) return false;
  const header =
    request.headers.get("x-nubut-webhook-token") ||
    request.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ||
    "";
  return tokensMatch(header, expected);
}
