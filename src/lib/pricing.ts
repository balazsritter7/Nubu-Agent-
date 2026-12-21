export const PRICING_NOTICE =
  "Minta árazási adatbázis, élesítéskor a NUBUT saját ártáblája kerül ide.";

export const VAT_RATE = 0.27;

export type QuoteOption = {
  id: string;
  label: string;
  unitNetHuf: number;
};

export type QuoteLine = {
  id: string;
  label: string;
  optionId: string;
  quantity: number;
  unitNetHuf: number;
};

export type QuoteTotals = {
  netHuf: number;
  vatHuf: number;
  grossHuf: number;
};

type FurnitureKey =
  | "konyha"
  | "gardrob"
  | "lakas"
  | "nappali"
  | "uzleti";

type LineKey = "carcass" | "front" | "extras" | "survey" | "install";

const FURNITURE_BASE: Record<FurnitureKey, Record<LineKey, number>> = {
  konyha: {
    carcass: 1_850_000,
    front: 920_000,
    extras: 480_000,
    survey: 180_000,
    install: 240_000,
  },
  gardrob: {
    carcass: 1_240_000,
    front: 760_000,
    extras: 210_000,
    survey: 150_000,
    install: 190_000,
  },
  lakas: {
    carcass: 3_400_000,
    front: 1_860_000,
    extras: 720_000,
    survey: 260_000,
    install: 380_000,
  },
  nappali: {
    carcass: 980_000,
    front: 540_000,
    extras: 260_000,
    survey: 140_000,
    install: 160_000,
  },
  uzleti: {
    carcass: 2_650_000,
    front: 1_420_000,
    extras: 640_000,
    survey: 240_000,
    install: 320_000,
  },
};

const SIZE_FACTOR: Record<string, number> = {
  small: 0.72,
  medium: 1,
  large: 1.65,
  business: 1.9,
};

const FRONT_FACTOR: Record<string, number> = {
  tolgy: 1.12,
  dio: 1.22,
  mdf: 1,
  kombinált: 1.08,
  bizonytalan: 1.04,
};

const LINE_META: Array<{ id: LineKey; label: string; options: Array<{ id: string; label: string; factor: number }> }> = [
  {
    id: "carcass",
    label: "Korpusz és vasalat",
    options: [
      { id: "alap", label: "Alap vasalat", factor: 1 },
      { id: "premium", label: "Prémium Blum vasalat", factor: 1.18 },
    ],
  },
  {
    id: "front",
    label: "Frontfelület",
    options: [
      { id: "tabla", label: "Táblás front", factor: 1 },
      { id: "tolgy", label: "Natúr tölgy furnér", factor: 1.12 },
      { id: "mdf", label: "Matt festett MDF", factor: 0.96 },
    ],
  },
  {
    id: "extras",
    label: "Munkalap és kiegészítők",
    options: [
      { id: "teljes", label: "Munkalap", factor: 1 },
      { id: "kompakt", label: "Kompakt munkalap", factor: 0.84 },
      { id: "ko", label: "Kő / kvarc munkalap", factor: 1.28 },
    ],
  },
  {
    id: "survey",
    label: "Felmérés és tervezés",
    options: [
      { id: "helyszini", label: "Helyszíni felmérés", factor: 1 },
      { id: "latvany", label: "3D látványtervvel", factor: 1.22 },
    ],
  },
  {
    id: "install",
    label: "Szállítás és beépítés",
    options: [
      { id: "teljes", label: "Beépítéssel", factor: 1 },
      { id: "szallitas", label: "Csak szállítás", factor: 0.55 },
    ],
  },
];

function fold(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "");
}

export function furnitureKey(furnitureType: string | null | undefined): FurnitureKey {
  const value = fold(furnitureType ?? "");
  if (value.includes("gardrob") || value.includes("szekreny")) return "gardrob";
  if (value.includes("uzleti") || value.includes("iroda") || value.includes("vendeg")) return "uzleti";
  if (value.includes("nappali") || value.includes("furdo")) return "nappali";
  if (value.includes("lakas") || value.includes("haz")) return "lakas";
  return "konyha";
}

export function sizeKey(projectSize: string | null | undefined): keyof typeof SIZE_FACTOR {
  const value = fold(projectSize ?? "");
  if (value.includes("uzleti") || value.includes("vendeg")) return "business";
  if (value.includes("teljes") || value.includes("haz") || value.includes("lakas")) return "large";
  if (value.includes("kisebb") || value.includes("1 helyiseg")) return "small";
  return "medium";
}

export function frontKey(frontMaterial: string | null | undefined): keyof typeof FRONT_FACTOR {
  const value = fold(frontMaterial ?? "");
  if (value.includes("dio")) return "dio";
  if (value.includes("mdf") || value.includes("festett")) return "mdf";
  if (value.includes("kombinalt")) return "kombinált";
  if (value.includes("bizonytalan") || value.includes("tanacs")) return "bizonytalan";
  return "tolgy";
}

function roundHuf(value: number): number {
  return Math.round(value / 1000) * 1000;
}

export function optionsForLine(
  lineId: string,
  input: {
    furnitureType?: string | null;
    projectSize?: string | null;
    frontMaterial?: string | null;
  },
): QuoteOption[] {
  const line = LINE_META.find((item) => item.id === lineId);
  if (!line) return [];
  const base =
    FURNITURE_BASE[furnitureKey(input.furnitureType)][line.id] *
    SIZE_FACTOR[sizeKey(input.projectSize)] *
    (line.id === "front" || line.id === "carcass" ? FRONT_FACTOR[frontKey(input.frontMaterial)] : 1);
  return line.options.map((option) => ({
    id: option.id,
    label: option.label,
    unitNetHuf: roundHuf(base * option.factor),
  }));
}

export function defaultQuoteLines(input: {
  furnitureType?: string | null;
  projectSize?: string | null;
  frontMaterial?: string | null;
}): QuoteLine[] {
  return LINE_META.map((line) => {
    const option = optionsForLine(line.id, input)[0];
    return {
      id: line.id,
      label: line.label,
      optionId: option.id,
      quantity: 1,
      unitNetHuf: option.unitNetHuf,
    };
  });
}

export function normalizeQuoteLines(
  lines: Array<Partial<QuoteLine>> | undefined,
  input: {
    furnitureType?: string | null;
    projectSize?: string | null;
    frontMaterial?: string | null;
  },
): QuoteLine[] {
  const defaults = defaultQuoteLines(input);
  if (!lines || lines.length === 0) return defaults;
  return defaults.map((fallback) => {
    const incoming = lines.find((line) => line.id === fallback.id);
    const options = optionsForLine(fallback.id, input);
    const option = options.find((item) => item.id === incoming?.optionId) ?? options[0];
    const quantity = Number(incoming?.quantity);
    const safeQuantity = Number.isInteger(quantity) && quantity >= 1 && quantity <= 20 ? quantity : 1;
    return {
      id: fallback.id,
      label: fallback.label,
      optionId: option.id,
      quantity: safeQuantity,
      unitNetHuf: option.unitNetHuf,
    };
  });
}

export function quoteTotals(lines: QuoteLine[]): QuoteTotals {
  const netHuf = lines.reduce((sum, line) => sum + line.quantity * line.unitNetHuf, 0);
  const vatHuf = Math.round(netHuf * VAT_RATE);
  return { netHuf, vatHuf, grossHuf: netHuf + vatHuf };
}

export function formatHuf(value: number): string {
  return `${Math.round(value).toString().replace(/\B(?=(\d{3})+(?!\d))/g, " ")} Ft`;
}

export function lineOptionsCatalog(input: {
  furnitureType?: string | null;
  projectSize?: string | null;
  frontMaterial?: string | null;
}): Record<string, QuoteOption[]> {
  return Object.fromEntries(LINE_META.map((line) => [line.id, optionsForLine(line.id, input)]));
}
