import {
  COMPLETION_QUALIFIED,
  COMPLETION_REVIEW,
  GREETING,
  GREETING_CONTINUE,
  INBOUND_CHAT_NOTE,
  QUESTIONS,
  REASK,
} from "./copy";
import {
  cleanAnswer,
  normalizeFurnitureType,
} from "./extract";
import { hashToken, newAccessToken, newId } from "./ids";
import {
  addMessage,
  countUploads,
  getLead,
  getLeadTokenHash,
  insertLead,
  listMessages,
  listUploads,
  logActivity,
  rescoreLead,
  updateLeadFields,
} from "./leads";
import { phraseAssistantMessage } from "./llm";
import { dispatchQualifiedNotification } from "./notify";
import { parseBudgetHuf } from "./qualification";
import { sheetFromLead } from "./sheet";
import { assessmentComplete } from "./assessment";
import { journeyPayload, markAssessmentComplete, readJourney } from "./journey";
import {
  validateBudget,
  validateEmail,
  validateFront,
  validateFurniture,
  validateLocation,
  validateName,
  validatePhone,
  validatePlans,
  validateSchedule,
  validateSize,
} from "./validate";
import type { LeadRecord } from "./types";
import { getSettings } from "./leads";

export type IntakePrefill = {
  name?: string;
  email?: string;
  phone?: string;
  message?: string;
};

export async function startConversation(input: {
  source: string;
  environment: string;
  inboundNote?: string;
  prefill?: IntakePrefill;
}): Promise<{ lead: LeadRecord; accessToken: string }> {
  const id = newId("lead");
  const accessToken = newAccessToken();
  const inboundNote = input.inboundNote?.trim() || INBOUND_CHAT_NOTE;
  let lead = await insertLead({
    id,
    accessTokenHash: hashToken(accessToken),
    source: input.source,
    environment: input.environment,
    status: "waiting",
    inboundNote,
  });
  await addMessage(id, "system", inboundNote);

  const name = validateName(input.prefill?.name ?? "") ?? "";
  const email = validateEmail(input.prefill?.email ?? "") ?? "";
  const phone = validatePhone(input.prefill?.phone ?? "") ?? "";
  const note = input.prefill?.message?.trim() ?? "";
  if (name || email || phone || note) {
    lead = await updateLeadFields(id, {
      contactName: name || null,
      contactEmail: email || null,
      contactPhone: phone || null,
      notes: note || null,
      status: "qualifying",
    });
    await addMessage(
      id,
      "user",
      [name, email, phone, note].filter(Boolean).join(", "),
    );
  }

  const nextStep = firstOpenStep(lead);
  const opening =
    nextStep === 1
      ? GREETING
      : `${GREETING_CONTINUE} ${nextStep <= 10 ? QUESTIONS[nextStep - 1].prompt : ""}`.trim();
  const greeting = await phraseAssistantMessage({
    fallback: opening,
  });
  await addMessage(id, "assistant", greeting);
  lead = await updateLeadFields(id, {
    currentStep: nextStep,
    status: name || email || phone ? "qualifying" : "waiting",
  });
  await logActivity(id, "lead_started", "Új előminősítő beszélgetés indult.", {
    source: input.source,
  });
  return { lead, accessToken };
}

function firstOpenStep(lead: LeadRecord): number {
  if (!lead.contactName) return 1;
  if (!lead.contactPhone) return 2;
  if (!lead.contactEmail) return 3;
  if (!lead.furnitureType) return 4;
  if (!lead.location) return 5;
  if (!lead.projectSize) return 6;
  if (!lead.schedule) return 7;
  if (!lead.plansNote) return 8;
  if (!lead.budgetRange) return 9;
  if (!lead.frontMaterial) return 10;
  return 11;
}

export async function assertLeadAccess(leadId: string, token: string | null): Promise<boolean> {
  if (!token) return false;
  const hash = await getLeadTokenHash(leadId);
  return Boolean(hash && hash === hashToken(token));
}

export async function answerQuestion(leadId: string, rawMessage: string): Promise<LeadRecord> {
  const lead = await getLead(leadId);
  if (!lead) throw new Error("A lead nem található.");
  if (lead.currentStep >= 11) {
    await addMessage(
      leadId,
      "assistant",
      lead.qualified ? COMPLETION_QUALIFIED : COMPLETION_REVIEW,
    );
    return lead;
  }

  const message = cleanAnswer(rawMessage).slice(0, 2000);
  if (!message) throw new Error("Kérem, írjon választ.");
  await addMessage(leadId, "user", message);
  if (lead.status === "waiting") {
    await updateLeadFields(leadId, { status: "qualifying" });
  }

  const step = lead.currentStep;
  const applied = await applyAnswer(lead, step, message);
  if (!applied.ok) {
    const retry = await phraseAssistantMessage({
      fallback: REASK[step] ?? "Kérem, pontosítsa a választ.",
    });
    await addMessage(leadId, "assistant", retry);
    return (await getLead(leadId))!;
  }

  const advanced = (await getLead(leadId))!;
  const nextStep = firstOpenStep(advanced);
  if (nextStep <= 10) {
    const next = QUESTIONS[nextStep - 1];
    const prompt = await phraseAssistantMessage({
      fallback: next.prompt,
    });
    await addMessage(leadId, "assistant", prompt);
    return updateLeadFields(leadId, { currentStep: nextStep, status: "qualifying" });
  }

  await updateLeadFields(leadId, { currentStep: 11 });
  let scored = await rescoreLead(leadId);
  if (assessmentComplete(scored)) {
    scored = await markAssessmentComplete(leadId);
  }
  const completion = assessmentComplete(scored) ? COMPLETION_QUALIFIED : COMPLETION_REVIEW;
  const closing = await phraseAssistantMessage({
    fallback: completion,
  });
  await addMessage(leadId, "assistant", closing);
  await logActivity(leadId, "qualification", "Az előminősítés lezárult.", {
    qualified: scored.qualified,
    score: scored.qualificationScore,
  });

  if (assessmentComplete(scored)) {
    const settings = await getSettings();
    await dispatchQualifiedNotification(scored, settings);
    await logActivity(leadId, "owner_notified", "A tulajdonosi értesítés naplózva.", {
      status: scored.status,
    });
  }
  return (await getLead(leadId)) ?? scored;
}

async function applyAnswer(
  lead: LeadRecord,
  step: number,
  message: string,
): Promise<{ ok: boolean }> {
  if (step === 1) {
    const name = validateName(message);
    if (!name) return { ok: false };
    await updateLeadFields(lead.id, { contactName: name });
    return { ok: true };
  }
  if (step === 2) {
    const phone = validatePhone(message);
    if (!phone) return { ok: false };
    const email = validateEmail(message);
    await updateLeadFields(lead.id, {
      contactPhone: phone,
      contactEmail: email || lead.contactEmail,
    });
    return { ok: true };
  }
  if (step === 3) {
    const email = validateEmail(message);
    if (!email) return { ok: false };
    await updateLeadFields(lead.id, { contactEmail: email });
    return { ok: true };
  }
  if (step === 4) {
    const furniture = validateFurniture(message);
    if (!furniture) return { ok: false };
    await updateLeadFields(lead.id, { furnitureType: normalizeFurnitureType(furniture) });
    return { ok: true };
  }
  if (step === 5) {
    const location = validateLocation(message);
    if (!location) return { ok: false };
    await updateLeadFields(lead.id, { location });
    return { ok: true };
  }
  if (step === 6) {
    const size = validateSize(message);
    if (!size) return { ok: false };
    await updateLeadFields(lead.id, { projectSize: size });
    return { ok: true };
  }
  if (step === 7) {
    const schedule = validateSchedule(message);
    if (!schedule) return { ok: false };
    await updateLeadFields(lead.id, { schedule });
    return { ok: true };
  }
  if (step === 8) {
    const uploads = await countUploads(lead.id);
    const plans = validatePlans(message, uploads);
    if (!plans) return { ok: false };
    await updateLeadFields(lead.id, { plansNote: plans });
    return { ok: true };
  }
  if (step === 9) {
    const budgetRange = validateBudget(message);
    if (!budgetRange) return { ok: false };
    const budget = parseBudgetHuf(budgetRange);
    await updateLeadFields(lead.id, {
      budgetRange,
      budgetMinHuf: budget.min,
      budgetMaxHuf: budget.max,
    });
    return { ok: true };
  }
  if (step === 10) {
    const front = validateFront(message);
    if (!front) return { ok: false };
    await updateLeadFields(lead.id, { frontMaterial: front });
    return { ok: true };
  }
  return { ok: false };
}

export async function conversationState(leadId: string) {
  const lead = await getLead(leadId);
  if (!lead) return null;
  const [messages, uploads, journey] = await Promise.all([
    listMessages(leadId),
    listUploads(leadId),
    readJourney(leadId),
  ]);
  const flow = assessmentComplete(lead) ? await journeyPayload(leadId) : null;
  return {
    lead,
    sheet: sheetFromLead(lead, uploads.length, uploads),
    messages,
    uploads,
    currentQuestion: lead.currentStep >= 1 && lead.currentStep <= 10 ? lead.currentStep : null,
    assessmentComplete: assessmentComplete(lead),
    journey: flow?.journey ?? journey,
    flow,
  };
}
