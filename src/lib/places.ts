import settlementData from "@/data/settlements.json";

const EXTRA_PLACES = [
  "Budapest",
  "Pest vármegye",
  "Balaton",
  "Balaton / Dunántúl",
  "Dunántúl",
  "Kelet-Magyarország",
  "Alföld",
  "Külföld",
  "Svájc",
  "Ausztria",
  "Németország",
  "Bécs",
  "Zürich",
  "Pozsony",
  "Kassa",
  "München",
  "Graz",
  "Salzburg",
];

const DISTRICT_LABELS = [
  "I",
  "II",
  "III",
  "IV",
  "V",
  "VI",
  "VII",
  "VIII",
  "IX",
  "X",
  "XI",
  "XII",
  "XIII",
  "XIV",
  "XV",
  "XVI",
  "XVII",
  "XVIII",
  "XIX",
  "XX",
  "XXI",
  "XXII",
  "XXIII",
];

export function foldPlace(value: string): string {
  return value
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

const PLACE_INDEX = buildIndex();

function buildIndex(): Map<string, string> {
  const index = new Map<string, string>();
  const add = (alias: string, canonical: string) => {
    const key = foldPlace(alias);
    if (key && !index.has(key)) index.set(key, canonical);
  };

  for (const name of settlementData.settlements) {
    add(name, name.startsWith("Budapest ") ? name.replace(" ker.", ". kerület") : name);
  }
  for (const county of settlementData.counties) {
    if (county === "főváros") continue;
    add(county, `${county} vármegye`);
    add(`${county} vármegye`, `${county} vármegye`);
    add(`${county} megye`, `${county} vármegye`);
  }
  for (const place of EXTRA_PLACES) add(place, place);

  add("budapest", "Budapest");
  for (let district = 1; district <= 23; district += 1) {
    const roman = DISTRICT_LABELS[district - 1];
    const canonical = `Budapest ${roman}. kerület`;
    add(`Budapest ${district}. kerület`, canonical);
    add(`Budapest ${district} kerület`, canonical);
    add(`Budapest ${roman} kerület`, canonical);
    add(`Budapest ${roman}. kerület`, canonical);
    add(`${roman}. kerület`, canonical);
    add(`${district}. kerület`, canonical);
  }
  return index;
}

export function resolvePlace(input: string): string | null {
  const folded = foldPlace(input);
  if (!folded || /^\d+$/.test(folded)) return null;

  const exact = PLACE_INDEX.get(folded);
  if (exact) return exact;

  const district = folded.match(/\b(?:budapest\s+)?([0-9]{1,2}|i{1,3}|iv|vi{0,3}|ix|xi{0,3}|xiv|xv|xvi{0,3}|xix|xxi{0,3}|xxiii)\s*kerulet\b/);
  if (district && (folded.includes("budapest") || folded.includes("kerulet"))) {
    const token = district[1];
    const number = /^\d+$/.test(token) ? Number(token) : DISTRICT_LABELS.indexOf(token.toUpperCase()) + 1;
    if (number >= 1 && number <= 23 && (folded.includes("budapest") || PLACE_INDEX.has(folded))) {
      return `Budapest ${DISTRICT_LABELS[number - 1]}. kerület`;
    }
  }

  let best: { canonical: string; length: number } | null = null;
  for (const [alias, canonical] of PLACE_INDEX) {
    if (alias.length < 3) continue;
    const pattern = new RegExp(`(?:^| )${alias.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?: |$)`);
    if (!pattern.test(folded)) continue;
    if (!best || alias.length > best.length) best = { canonical, length: alias.length };
  }
  if (!best) return null;
  if (best.canonical.startsWith("Budapest") && district) {
    const token = district[1];
    const number = /^\d+$/.test(token) ? Number(token) : DISTRICT_LABELS.indexOf(token.toUpperCase()) + 1;
    if (number >= 1 && number <= 23) return `Budapest ${DISTRICT_LABELS[number - 1]}. kerület`;
  }
  return best.canonical;
}
