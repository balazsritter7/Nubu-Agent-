import { assessmentComplete } from "./assessment";
import { sql } from "./db";
import {
  getLead,
  listActivity,
  listLeads,
  listMessages,
  listUploads,
  logActivity,
  updateLeadFields,
} from "./leads";
import {
  defaultQuoteLines,
  lineOptionsCatalog,
  normalizeQuoteLines,
  PRICING_NOTICE,
  quoteTotals,
  type QuoteLine,
} from "./pricing";
import { sheetFromLead } from "./sheet";
import type { LeadRecord, LeadStatus } from "./types";
export type JourneyPhase = 1 | 2 | 3 | 4;

export type JourneyChecklist = {
  dimensions: boolean;
  materials: boolean;
  deadline: boolean;
};

export type JourneyState = {
  phase: JourneyPhase;
  lines: QuoteLine[];
  checklist: JourneyChecklist;
  quoteApproved: boolean;
  followups: Array<{ id: string; active: boolean }>;
  booking: { date: string; time: string } | null;
};

export const FOLLOWUP_STEPS = [
  {
    id: "day2",
    title: "+2 nap, emlékeztető",
    delay: "Az ajánlat jóváhagyása után két nappal",
  },
  {
    id: "day5",
    title: "+5 nap, anyagminta és műhely",
    delay: "Az ajánlat jóváhagyása után öt nappal",
  },
  {
    id: "day10",
    title: "+10 nap, záró egyeztetés",
    delay: "Az ajánlat jóváhagyása után tíz nappal",
  },
] as const;

export const TIME_SLOTS = [
  "09:00",
  "09:30",
  "10:00",
  "10:30",
  "11:00",
  "11:30",
  "13:00",
  "13:30",
  "14:00",
  "14:30",
  "15:00",
  "15:30",
  "16:00",
  "16:30",
] as const;

const EMPTY_CHECKLIST: JourneyChecklist = {
  dimensions: false,
  materials: false,
  deadline: false,
};

export function emptyJourney(): JourneyState {
  return {
    phase: 1,
    lines: [],
    checklist: { ...EMPTY_CHECKLIST },
    quoteApproved: false,
    followups: FOLLOWUP_STEPS.map((step) => ({ id: step.id, active: true })),
    booking: null,
  };
}

function asPhase(value: unknown): JourneyPhase {
  return value === 2 || value === 3 || value === 4 ? value : 1;
}

export function parseJourney(raw: unknown): JourneyState {
  const base = emptyJourney();
  if (!raw || typeof raw !== "object") return base;
  const value = raw as Partial<JourneyState>;
  return {
    phase: asPhase(value.phase),
    lines: Array.isArray(value.lines) ? (value.lines as QuoteLine[]) : [],
    checklist: {
      dimensions: Boolean(value.checklist?.dimensions),
      materials: Boolean(value.checklist?.materials),
      deadline: Boolean(value.checklist?.deadline),
    },
    quoteApproved: Boolean(value.quoteApproved),
    followups: FOLLOWUP_STEPS.map((step) => {
      const found = value.followups?.find((item) => item.id === step.id);
      return { id: step.id, active: found ? Boolean(found.active) : true };
    }),
    booking:
      value.booking && typeof value.booking.date === "string" && typeof value.booking.time === "string"
        ? { date: value.booking.date, time: value.booking.time }
        : null,
  };
}

export async function readJourney(leadId: string): Promise<JourneyState> {
  const rows = await sql<{ journey: JourneyState | string | null }>(
    "select journey from leads where id = $1",
    [leadId],
  );
  const raw = rows[0]?.journey;
  if (typeof raw === "string") {
    try {
      return parseJourney(JSON.parse(raw));
    } catch {
      return emptyJourney();
    }
  }
  return parseJourney(raw);
}

export async function writeJourney(leadId: string, journey: JourneyState): Promise<JourneyState> {
  await sql("update leads set journey = $1::jsonb, updated_at = now() where id = $2", [
    JSON.stringify(journey),
    leadId,
  ]);
  return journey;
}

function pricingInput(lead: LeadRecord) {
  return {
    furnitureType: lead.furnitureType,
    projectSize: lead.projectSize,
    frontMaterial: lead.frontMaterial,
  };
}

export function followupPreview(lead: LeadRecord, stepId: string): { subject: string; body: string } {
  const name = lead.contactName?.trim() || "Érdeklődő";
  const furniture = lead.furnitureType?.trim() || "egyedi bútor";
  if (stepId === "day5") {
    return {
      subject: `NUBUT Furniture: anyagminta és műhelylátogatás, ${furniture}`,
      body: `Tisztelt ${name}!\n\nAz Ön ${furniture} projektjéhez szívesen bemutatjuk a választható anyagmintákat, és egyeztetett időpontban a műhelyt is megtekintheti. Kérem, jelezze, melyik nap felel meg Önnek.\n\nÜdvözlettel:\nVadász Márkó\nNUBUT Furniture`,
    };
  }
  if (stepId === "day10") {
    return {
      subject: `NUBUT Furniture: záró egyeztetés, ${furniture}`,
      body: `Tisztelt ${name}!\n\nAz Ön ${furniture} ajánlatával kapcsolatban záró egyeztetést ajánlok. Ezen pontosíthatjuk a méreteket, az anyagokat és a gyártási határidőt. Az ajánlat csak az Ön visszajelzése és az én jóváhagyásom után válik véglegessé.\n\nÜdvözlettel:\nVadász Márkó\nNUBUT Furniture`,
    };
  }
  return {
    subject: `NUBUT Furniture: emlékeztető az ajánlatról, ${furniture}`,
    body: `Tisztelt ${name}!\n\nEzúton emlékeztetem, hogy az Ön ${furniture} projektjéhez elkészített ajánlat áttekintésre vár. Amennyiben kérdése van a tételekkel vagy a határidővel kapcsolatban, kérem, jelezze.\n\nÜdvözlettel:\nVadász Márkó\nNUBUT Furniture`,
  };
}

export function weekdayOptions(from = new Date(), count = 10): Array<{ value: string; label: string }> {
  const days: Array<{ value: string; label: string }> = [];
  const cursor = new Date(from);
  cursor.setHours(12, 0, 0, 0);
  cursor.setDate(cursor.getDate() + 1);
  const formatter = new Intl.DateTimeFormat("hu-HU", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  });
  while (days.length < count) {
    const weekday = cursor.getDay();
    if (weekday !== 0 && weekday !== 6) {
      const value = [
        cursor.getFullYear(),
        String(cursor.getMonth() + 1).padStart(2, "0"),
        String(cursor.getDate()).padStart(2, "0"),
      ].join("-");
      days.push({ value, label: formatter.format(cursor) });
    }
    cursor.setDate(cursor.getDate() + 1);
  }
  return days;
}

function isWeekday(date: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
  const parsed = new Date(`${date}T12:00:00`);
  if (Number.isNaN(parsed.getTime())) return false;
  const day = parsed.getDay();
  return day !== 0 && day !== 6;
}

export async function ensureJourney(lead: LeadRecord): Promise<JourneyState> {
  const current = await readJourney(lead.id);
  if (!assessmentComplete(lead)) return current;
  const lines = normalizeQuoteLines(current.lines, pricingInput(lead));
  const next: JourneyState = {
    ...current,
    lines,
  };
  if (JSON.stringify(next) !== JSON.stringify(current)) {
    await writeJourney(lead.id, next);
  }
  return next;
}

export async function markAssessmentComplete(leadId: string): Promise<LeadRecord> {
  const lead = await getLead(leadId);
  if (!lead) throw new Error("A lead nem található.");
  if (!assessmentComplete(lead)) return lead;
  const updated = await updateLeadFields(leadId, {
    status: lead.status === "archived" ? "archived" : "prequalified",
    qualified: true,
  });
  const journey = await readJourney(leadId);
  await writeJourney(leadId, {
    ...journey,
    phase: 2,
    lines: normalizeQuoteLines(journey.lines, pricingInput(updated)),
  });
  await logActivity(leadId, "prequalified", "Az előminősítés elkészült, a kalkuláció megnyílt.", {
    status: "prequalified",
  });
  return updated;
}

function assertPhaseAccess(lead: LeadRecord, journey: JourneyState, phase: JourneyPhase): void {
  if (phase === 1) return;
  if (!assessmentComplete(lead)) {
    throw new Error("A kalkulációhoz előbb fejezze be az előminősítést.");
  }
  if (phase >= 3 && !journey.quoteApproved) {
    throw new Error("Az utánkövetéshez előbb hagyja jóvá az ajánlatot.");
  }
  if (phase === 4 && !journey.booking) {
    throw new Error("A riporthoz előbb foglaljon konzultációs időpontot.");
  }
}

export async function setJourneyPhase(leadId: string, phase: JourneyPhase): Promise<JourneyState> {
  const lead = await getLead(leadId);
  if (!lead) throw new Error("A lead nem található.");
  const journey = await ensureJourney(lead);
  assertPhaseAccess(lead, journey, phase);
  return writeJourney(leadId, { ...journey, phase });
}

export async function saveQuote(
  leadId: string,
  input: { lines?: Array<Partial<QuoteLine>>; checklist?: Partial<JourneyChecklist> },
): Promise<JourneyState> {
  const lead = await getLead(leadId);
  if (!lead) throw new Error("A lead nem található.");
  if (!assessmentComplete(lead)) throw new Error("A kalkulációhoz előbb fejezze be az előminősítést.");
  const journey = await ensureJourney(lead);
  if (journey.quoteApproved) return journey;
  const next: JourneyState = {
    ...journey,
    phase: 2,
    lines: normalizeQuoteLines(input.lines ?? journey.lines, pricingInput(lead)),
    checklist: {
      dimensions: input.checklist?.dimensions ?? journey.checklist.dimensions,
      materials: input.checklist?.materials ?? journey.checklist.materials,
      deadline: input.checklist?.deadline ?? journey.checklist.deadline,
    },
  };
  await writeJourney(leadId, next);
  return next;
}

export async function approveQuote(leadId: string, checklist: JourneyChecklist): Promise<JourneyState> {
  const lead = await getLead(leadId);
  if (!lead) throw new Error("A lead nem található.");
  if (!assessmentComplete(lead)) throw new Error("A kalkulációhoz előbb fejezze be az előminősítést.");
  if (!checklist.dimensions || !checklist.materials || !checklist.deadline) {
    throw new Error("Az ajánlat jóváhagyásához mindhárom ellenőrzési pontot be kell jelölni.");
  }
  const journey = await ensureJourney(lead);
  const next: JourneyState = {
    ...journey,
    checklist,
    quoteApproved: true,
    phase: 3,
    lines: normalizeQuoteLines(journey.lines, pricingInput(lead)),
  };
  await writeJourney(leadId, next);
  await updateLeadFields(leadId, { status: "quote_approved" });
  await logActivity(leadId, "quote_approved", "Vadász Márkó jóváhagyta az ajánlatot.", {
    totals: quoteTotals(next.lines),
  });
  return next;
}

export async function setFollowupActive(
  leadId: string,
  stepId: string,
  active: boolean,
): Promise<JourneyState> {
  const lead = await getLead(leadId);
  if (!lead) throw new Error("A lead nem található.");
  const journey = await ensureJourney(lead);
  if (!journey.quoteApproved) throw new Error("Az utánkövetéshez előbb hagyja jóvá az ajánlatot.");
  if (!FOLLOWUP_STEPS.some((step) => step.id === stepId)) {
    throw new Error("Ismeretlen utánkövetési lépés.");
  }
  const next: JourneyState = {
    ...journey,
    phase: 3,
    followups: journey.followups.map((item) => (item.id === stepId ? { ...item, active } : item)),
  };
  await writeJourney(leadId, next);
  await logActivity(
    leadId,
    "followup",
    active ? "Az utánkövetési lépés aktív." : "Az utánkövetési lépés szünetel.",
    { stepId, active },
  );
  return next;
}

export async function bookConsultation(
  leadId: string,
  date: string,
  time: string,
): Promise<JourneyState> {
  const lead = await getLead(leadId);
  if (!lead) throw new Error("A lead nem található.");
  const journey = await ensureJourney(lead);
  if (!journey.quoteApproved) throw new Error("Az időpontfoglaláshoz előbb hagyja jóvá az ajánlatot.");
  if (!isWeekday(date) || !TIME_SLOTS.includes(time as (typeof TIME_SLOTS)[number])) {
    throw new Error("Kérem, hétköznapot és 30 perces időpontot válasszon.");
  }
  const next: JourneyState = {
    ...journey,
    booking: { date, time },
    phase: 4,
  };
  await writeJourney(leadId, next);
  await updateLeadFields(leadId, { status: "booked" });
  await logActivity(leadId, "consultation_booked", "A 30 perces konzultáció időpontja rögzítve.", {
    date,
    time,
  });
  return next;
}

function averageResponseMinutes(messages: Array<{ role: string; createdAt: string }>): number | null {
  const gaps: number[] = [];
  for (let index = 0; index < messages.length; index += 1) {
    if (messages[index].role !== "user") continue;
    const reply = messages.slice(index + 1).find((message) => message.role === "assistant");
    if (!reply) continue;
    const gap = new Date(reply.createdAt).getTime() - new Date(messages[index].createdAt).getTime();
    if (gap >= 0) gaps.push(gap / 60000);
  }
  if (gaps.length === 0) return null;
  return Math.round((gaps.reduce((sum, gap) => sum + gap, 0) / gaps.length) * 10) / 10;
}

export async function journeyPayload(leadId: string) {
  const lead = await getLead(leadId);
  if (!lead) return null;
  const journey = assessmentComplete(lead) ? await ensureJourney(lead) : await readJourney(leadId);
  const uploads = await listUploads(leadId);
  const totals = quoteTotals(journey.lines.length > 0 ? journey.lines : defaultQuoteLines(pricingInput(lead)));
  const samples = (await listLeads({})).filter((item) => item.isSample);
  const sampleJourneys = await Promise.all(samples.map((item) => readJourney(item.id)));
  const activeComplete = assessmentComplete(lead);
  const inquiries = samples.length + (lead.isSample ? 0 : 1);
  const prequalified =
    samples.filter((item) => item.qualified || item.status === "notified" || item.status === "prequalified").length +
    (activeComplete ? 1 : 0);
  const approvedQuotes =
    sampleJourneys.filter((item) => item.quoteApproved).length + (journey.quoteApproved ? 1 : 0);
  const booked =
    sampleJourneys.filter((item) => item.booking).length + (journey.booking ? 1 : 0);
  const messages = await listMessages(leadId);
  const activity = await listActivity(leadId);
  const statusCounts = new Map<string, number>();
  const bump = (status: LeadStatus) => statusCounts.set(status, (statusCounts.get(status) ?? 0) + 1);
  for (const sample of samples) bump(sample.status);
  if (!lead.isSample) bump(lead.status);

  return {
    lead: {
      id: lead.id,
      currentStep: lead.currentStep,
      status: lead.status,
    },
    sheet: sheetFromLead(lead, uploads.length, uploads),
    assessmentComplete: activeComplete,
    journey,
    pricingNotice: PRICING_NOTICE,
    options: lineOptionsCatalog(pricingInput(lead)),
    totals,
    followups: FOLLOWUP_STEPS.map((step) => ({
      ...step,
      active: journey.followups.find((item) => item.id === step.id)?.active ?? true,
      preview: followupPreview(lead, step.id),
    })),
    calendar: {
      days: weekdayOptions(),
      slots: [...TIME_SLOTS],
      demoNote: "Google Naptár demó. A foglalás ebben a felületben rögzül, külső naptárba nem kerül.",
    },
    report: {
      inquiries,
      prequalified,
      approvedQuotes,
      booked,
      averageResponseMinutes: averageResponseMinutes(messages),
      statusBreakdown: [...statusCounts.entries()].map(([status, count]) => ({ status, count })),
      leads: [
        {
          id: lead.id,
          name: lead.contactName || "Aktív érdeklődő",
          furnitureType: lead.furnitureType || "-",
          status: lead.status,
          sample: false,
          quoteApproved: journey.quoteApproved,
          booking: journey.booking,
        },
        ...samples.map((sample, index) => ({
          id: sample.id,
          name: sample.contactName || "Minta érdeklődő",
          furnitureType: sample.furnitureType || "-",
          status: sample.status,
          sample: true,
          quoteApproved: sampleJourneys[index]?.quoteApproved ?? false,
          booking: sampleJourneys[index]?.booking ?? null,
        })),
      ],
      activity: activity.slice(0, 12).map((item) => ({
        id: item.id,
        message: item.message,
        createdAt: item.createdAt,
      })),
    },
  };
}
