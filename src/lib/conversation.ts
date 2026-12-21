import {
  COMPLETION_QUALIFIED,
  COMPLETION_REVIEW,
  GREETING,
  INBOUND_CHAT_NOTE,
  QUESTIONS,
  REASK,
} from "./copy";
import {
  cleanAnswer,
  extractEmail,
  extractPhone,
  looksLikeSkipPlans,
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
import { sheetFromLead, sheetSummary } from "./sheet";
import type { LeadRecord } from "./types";
import { getSettings } from "./leads";

export async function startConversation(input: {
  source: string;
  environment: string;
  inboundNote?: string;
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
  const greeting = await phraseAssistantMessage({
    fallback: `${GREETING} ${QUESTIONS[0].prompt}`,
    sheetSummary: sheetSummary(sheetFromLead(lead, 0)),
  });
  await addMessage(id, "assistant", greeting);
  lead = await updateLeadFields(id, { currentStep: 1, status: "waiting" });
  await logActivity(id, "lead_started", "Új előminősítő beszélgetés indult.", {
    source: input.source,
  });
  return { lead, accessToken };
}

export async function assertLeadAccess(leadId: string, token: string | null): Promise<boolean> {
  if (!token) return false;
  const hash = await getLeadTokenHash(leadId);
  return Boolean(hash && hash === hashToken(token));
}

export async function answerQuestion(leadId: string, rawMessage: string): Promise<LeadRecord> {
  const lead = await getLead(leadId);
  if (!lead) throw new Error("A lead nem található.");
  if (lead.currentStep >= 10) {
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
      sheetSummary: sheetSummary(sheetFromLead(lead, await countUploads(leadId))),
      userMessage: message,
    });
    await addMessage(leadId, "assistant", retry);
    return (await getLead(leadId))!;
  }

  if (step < 9) {
    const next = QUESTIONS[step];
    const updated = (await getLead(leadId))!;
    const uploads = await listUploads(leadId);
    const prompt = await phraseAssistantMessage({
      fallback: next.prompt,
      sheetSummary: sheetSummary(sheetFromLead(updated, uploads.length, uploads)),
      userMessage: message,
    });
    await addMessage(leadId, "assistant", prompt);
    return updateLeadFields(leadId, { currentStep: step + 1, status: "qualifying" });
  }

  await updateLeadFields(leadId, { currentStep: 10 });
  let scored = await rescoreLead(leadId);
  const completion = scored.qualified ? COMPLETION_QUALIFIED : COMPLETION_REVIEW;
  const closing = await phraseAssistantMessage({
    fallback: completion,
    sheetSummary: sheetSummary(
      sheetFromLead(scored, await countUploads(leadId), await listUploads(leadId)),
    ),
    userMessage: message,
  });
  await addMessage(leadId, "assistant", closing);
  await logActivity(leadId, "qualification", "Az előminősítés lezárult.", {
    qualified: scored.qualified,
    score: scored.qualificationScore,
  });

  if (scored.qualified && scored.status !== "notified") {
    const settings = await getSettings();
    await dispatchQualifiedNotification(scored, settings);
    scored = await updateLeadFields(leadId, { status: "notified" });
    await logActivity(leadId, "owner_notified", "A tulajdonosi értesítés naplózva.", {
      status: "notified",
    });
  }
  return scored;
}

async function applyAnswer(
  lead: LeadRecord,
  step: number,
  message: string,
): Promise<{ ok: boolean }> {
  if (step === 1) {
    if (message.length < 2) return { ok: false };
    await updateLeadFields(lead.id, { contactName: message });
    return { ok: true };
  }
  if (step === 2) {
    const email = extractEmail(message);
    const phone = extractPhone(message);
    if (!email || !phone) return { ok: false };
    await updateLeadFields(lead.id, { contactEmail: email, contactPhone: phone });
    return { ok: true };
  }
  if (step === 3) {
    if (message.length < 2) return { ok: false };
    await updateLeadFields(lead.id, { furnitureType: normalizeFurnitureType(message) });
    return { ok: true };
  }
  if (step === 4) {
    if (message.length < 2) return { ok: false };
    await updateLeadFields(lead.id, { location: message });
    return { ok: true };
  }
  if (step === 5) {
    if (message.length < 1) return { ok: false };
    await updateLeadFields(lead.id, { projectSize: message });
    return { ok: true };
  }
  if (step === 6) {
    if (message.length < 2) return { ok: false };
    await updateLeadFields(lead.id, { schedule: message });
    return { ok: true };
  }
  if (step === 7) {
    const uploads = await countUploads(lead.id);
    if (uploads === 0 && !looksLikeSkipPlans(message) && message.length < 2) {
      return { ok: false };
    }
    await updateLeadFields(lead.id, {
      plansNote: uploads > 0 ? `${uploads} feltöltött fájl` : message,
    });
    return { ok: true };
  }
  if (step === 8) {
    if (message.length < 2) return { ok: false };
    const budget = parseBudgetHuf(message);
    await updateLeadFields(lead.id, {
      budgetRange: message,
      budgetMinHuf: budget.min,
      budgetMaxHuf: budget.max,
    });
    return { ok: true };
  }
  if (step === 9) {
    if (message.length < 2) return { ok: false };
    await updateLeadFields(lead.id, { frontMaterial: message });
    return { ok: true };
  }
  return { ok: false };
}

export async function conversationState(leadId: string) {
  const lead = await getLead(leadId);
  if (!lead) return null;
  const [messages, uploads] = await Promise.all([listMessages(leadId), listUploads(leadId)]);
  return {
    lead,
    sheet: sheetFromLead(lead, uploads.length, uploads),
    messages,
    uploads,
    currentQuestion: lead.currentStep >= 1 && lead.currentStep <= 9 ? lead.currentStep : null,
  };
}
