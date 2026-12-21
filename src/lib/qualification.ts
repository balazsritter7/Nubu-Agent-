import type { LeadRecord, QualificationSettings } from "./types";

export const DEFAULT_SETTINGS: QualificationSettings = {
  budgetFloorHuf: null,
  serviceArea: "[kitöltendő]",
  minLeadTimeDays: null,
  notifyEmail: "vadaszmarko@nubut.hu",
  notifyWebhookUrl: "",
};

export function isUnsetRule(value: string | null | undefined): boolean {
  const text = (value ?? "").trim();
  return text === "" || text === "[kitöltendő]";
}

export function parseBudgetHuf(input: string): {
  min: number | null;
  max: number | null;
} {
  const text = input.toLowerCase().replace(/\s+/g, " ");
  if (!text.trim()) return { min: null, max: null };

  const million = /(\d+(?:[.,]\d+)?)\s*(?:-|tól|től)?\s*(\d+(?:[.,]\d+)?)?\s*millió/;
  const millionMatch = text.match(million);
  if (millionMatch) {
    const first = Number(millionMatch[1].replace(",", "."));
    const second = millionMatch[2]
      ? Number(millionMatch[2].replace(",", "."))
      : first;
    const min = Math.round(Math.min(first, second) * 1_000_000);
    const max = Math.round(Math.max(first, second) * 1_000_000);
    return { min, max };
  }

  const numbers = [...text.matchAll(/(\d[\d.\s]{2,})/g)]
    .map((match) => Number(match[1].replace(/[.\s]/g, "")))
    .filter((value) => Number.isFinite(value) && value >= 10000);
  if (numbers.length === 0) return { min: null, max: null };
  return { min: Math.min(...numbers), max: Math.max(...numbers) };
}

export function parseLooseDate(input: string, now = new Date()): Date | null {
  const text = input.toLowerCase();
  const iso = text.match(/(20\d{2})[.\-/](\d{1,2})[.\-/](\d{1,2})/);
  if (iso) {
    const date = new Date(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3]));
    return Number.isNaN(date.getTime()) ? null : date;
  }
  const hu = text.match(/(20\d{2})\.\s*([a-záéíóöőúüű]+)/);
  const months: Record<string, number> = {
    január: 0,
    februar: 1,
    február: 1,
    március: 2,
    aprilis: 3,
    április: 3,
    majus: 4,
    május: 4,
    junius: 5,
    június: 5,
    julius: 6,
    július: 6,
    augusztus: 7,
    szeptember: 8,
    oktober: 9,
    október: 9,
    november: 10,
    december: 11,
  };
  if (hu && months[hu[2]] !== undefined) {
    return new Date(Number(hu[1]), months[hu[2]], 1);
  }
  const monthOnly = text.match(
    /(január|február|március|április|május|június|július|augusztus|szeptember|október|november|december)/,
  );
  if (monthOnly) {
    const month = months[monthOnly[1]];
    const year = month < now.getMonth() ? now.getFullYear() + 1 : now.getFullYear();
    return new Date(year, month, 1);
  }
  return null;
}

export type QualificationResult = {
  score: number;
  qualified: boolean;
  reasons: string[];
};

export function qualifyLead(
  lead: Pick<
    LeadRecord,
    | "contactName"
    | "contactEmail"
    | "contactPhone"
    | "furnitureType"
    | "location"
    | "projectSize"
    | "schedule"
    | "budgetRange"
    | "budgetMaxHuf"
    | "frontMaterial"
    | "plansNote"
  >,
  settings: QualificationSettings,
  uploadCount: number,
  now = new Date(),
): QualificationResult {
  const reasons: string[] = [];
  let score = 0;

  const required: Array<[string, string | null]> = [
    ["Név", lead.contactName],
    ["Telefonszám", lead.contactPhone],
    ["E-mail cím", lead.contactEmail],
    ["Bútor típusa", lead.furnitureType],
    ["Helyszín", lead.location],
    ["Projekt mérete", lead.projectSize],
    ["Ütemezés", lead.schedule],
    ["Költségkeret", lead.budgetRange],
    ["Frontanyag", lead.frontMaterial],
  ];

  for (const [label, value] of required) {
    if (value && value.trim()) score += 10;
    else reasons.push(`${label} hiányzik.`);
  }

  if (uploadCount > 0) {
    score += 10;
  } else if (lead.plansNote) {
    reasons.push("Terv még nem érkezett, az érdeklődő jelezte a feltöltés hiányát.");
  } else {
    reasons.push("Terv, alaprajz vagy fotó még nem érkezett.");
  }

  if (settings.budgetFloorHuf != null) {
    if (lead.budgetMaxHuf == null) {
      reasons.push(
        "A költségkeret alsó határa be van állítva, de a megadott sávból nem olvasható ki összeg.",
      );
    } else if (lead.budgetMaxHuf < settings.budgetFloorHuf) {
      reasons.push(
        "A megadott költségkeret a beállított alsó határ alatt van. Márkó dönt a további egyeztetésről.",
      );
    } else {
      score += 5;
    }
  } else {
    reasons.push("A költségkeret alsó határa még [kitöltendő], ezért ez a szabály nem zár ki senkit.");
  }

  if (!isUnsetRule(settings.serviceArea)) {
    const areas = settings.serviceArea
      .split(/[,;]/)
      .map((part) => part.trim().toLowerCase())
      .filter(Boolean);
    const location = (lead.location ?? "").toLowerCase();
    const match = areas.some((area) => location.includes(area));
    if (!match) {
      reasons.push(
        "A helyszín nem esik a beállított kiszolgálási területre. Márkó dönt a további egyeztetésről.",
      );
    } else {
      score += 5;
    }
  } else {
    reasons.push("A kiszolgálási terület még [kitöltendő], ezért ez a szabály nem zár ki senkit.");
  }

  if (settings.minLeadTimeDays != null && lead.schedule) {
    const parsed = parseLooseDate(lead.schedule, now);
    if (!parsed) {
      reasons.push("Az ütemezés automatikusan nem értelmezhető, Márkó nézi át.");
    } else {
      const diffDays = Math.round(
        (parsed.getTime() - now.getTime()) / (1000 * 60 * 60 * 24),
      );
      if (diffDays < settings.minLeadTimeDays) {
        reasons.push(
          "A kért ütemezés rövidebb a beállított minimális átfutásnál. Márkó dönt a további egyeztetésről.",
        );
      } else {
        score += 5;
      }
    }
  } else if (settings.minLeadTimeDays == null) {
    reasons.push("A minimális átfutás még [kitöltendő], ezért ez a szabály nem zár ki senkit.");
  }

  const missingRequired = required.some(([, value]) => !value || !value.trim());
  const ruleFailed = reasons.some(
    (reason) =>
      reason.includes("alsó határ alatt") ||
      reason.includes("nem esik a beállított") ||
      reason.includes("rövidebb a beállított"),
  );

  return {
    score,
    qualified: !missingRequired && !ruleFailed,
    reasons,
  };
}
