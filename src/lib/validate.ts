import { SUGGESTED_OPTIONS } from "./copy";
import { extractEmail, extractPhone } from "./extract";
import { resolvePlace, foldPlace } from "./places";

const GIBBERISH = new Set([
  "asdf",
  "asdfg",
  "qwer",
  "qwerty",
  "zxcv",
  "hjkl",
  "aaa",
  "bbb",
  "ccc",
  "xxx",
  "abc",
  "teszt123",
]);

const VOWELS = /[aeiouáéíóöőúüű]/i;

export function isGibberish(text: string): boolean {
  const folded = foldPlace(text);
  if (!folded) return true;
  if (/^\d+$/.test(folded)) return true;
  if (GIBBERISH.has(folded.replace(/ /g, ""))) return true;
  const letters = folded.replace(/[^a-z]/g, "");
  if (letters.length >= 3 && new Set(letters).size === 1) return true;
  if (letters.length >= 2 && !VOWELS.test(text) && !/\d/.test(text)) return true;
  return false;
}

export function validateName(text: string): string | null {
  const value = text.trim();
  if (value.length < 2 || isGibberish(value)) return null;
  if (!/\p{L}/u.test(value)) return null;
  if (/\d/.test(value)) return null;
  if (!/^[\p{L}][\p{L} .'-]*$/u.test(value)) return null;
  return value;
}

export function validateEmail(text: string): string | null {
  const email = extractEmail(text);
  if (!email) return null;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return null;
  return email;
}

export function validatePhone(text: string): string | null {
  const phone = extractPhone(text);
  if (!phone) return null;
  const digits = phone.replace(/\D/g, "");
  if (digits.length < 9 || digits.length > 15) return null;
  return phone;
}

export function validateContact(text: string): { email: string | null; phone: string | null } | null {
  const email = validateEmail(text);
  const phone = validatePhone(text);
  if (!email && !phone) return null;
  return { email, phone };
}

function matchesOption(step: number, text: string): string | null {
  const folded = foldPlace(text);
  const option = (SUGGESTED_OPTIONS[step] ?? []).find(
    (item) => item.action !== "focus" && item.action !== "upload" && foldPlace(item.value) === folded,
  );
  return option?.value ?? null;
}

function hasAny(text: string, words: string[]): boolean {
  const folded = foldPlace(text);
  return words.some((word) => folded.includes(foldPlace(word)));
}

export function validateFurniture(text: string): string | null {
  const option = matchesOption(4, text);
  if (option) return option;
  if (isGibberish(text) || /^\d+$/.test(text.trim())) return null;
  if (
    !hasAny(text, [
      "konyha",
      "gardrob",
      "szekreny",
      "butor",
      "nappali",
      "furdo",
      "iroda",
      "enterior",
      "lakas",
      "polc",
      "agy",
      "asztal",
      "komod",
      "eloszoba",
      "egyedi",
    ])
  ) {
    return null;
  }
  return text.trim();
}

export function validateLocation(text: string): string | null {
  const option = matchesOption(5, text);
  if (option) return option;
  return resolvePlace(text);
}

export function validateSize(text: string): string | null {
  const option = matchesOption(6, text);
  if (option) return option;
  if (isGibberish(text) || /^\d+([.,]\d+)?$/.test(text.trim())) return null;
  const hasUnit = hasAny(text, [
    "meter",
    "fm",
    "folyometer",
    "nm",
    "negyzetmeter",
    "negyzet",
    "cm",
    "helyiseg",
    "szoba",
    "lakas",
    "haz",
    "konyha",
    "butor",
    "projekt",
  ]);
  if (!hasUnit) return null;
  return text.trim();
}

export function validateSchedule(text: string): string | null {
  const option = matchesOption(7, text);
  if (option) return option;
  if (isGibberish(text) || /^\d+$/.test(text.trim())) return null;
  if (
    !hasAny(text, [
      "honap",
      "het",
      "ev",
      "tavasz",
      "nyar",
      "osz",
      "tel",
      "rugalmas",
      "tervezes",
      "belul",
      "azonnal",
      "202",
    ])
  ) {
    return null;
  }
  return text.trim();
}

export function validatePlans(text: string, uploadCount: number): string | null {
  if (uploadCount > 0) return `${uploadCount} feltöltött fájl`;
  const option = matchesOption(8, text);
  if (option) return option;
  if (text.includes("Most töltök fel")) return null;
  if (isGibberish(text) || /^\d+$/.test(text.trim())) return null;
  if (
    !hasAny(text, [
      "alaprajz",
      "terv",
      "foto",
      "vazlat",
      "nincs",
      "kesobb",
      "elkepzeles",
      "feltolt",
      "kuldom",
    ])
  ) {
    return null;
  }
  return text.trim();
}

export function validateBudget(text: string): string | null {
  const option = matchesOption(9, text);
  if (option) return option;
  if (isGibberish(text) || /^\d+$/.test(text.trim())) return null;
  if (
    !hasAny(text, ["millio", "ezer", "ft", "huf", "eur", "forint", "keret", "nincs", "bizonytalan"])
  ) {
    return null;
  }
  return text.trim();
}

export function validateFront(text: string): string | null {
  const option = matchesOption(10, text);
  if (option) return option;
  if (isGibberish(text) || /^\d+$/.test(text.trim())) return null;
  if (
    !hasAny(text, [
      "tolgy",
      "dio",
      "mdf",
      "furner",
      "festett",
      "matt",
      "fa",
      "lakk",
      "fenyo",
      "koris",
      "bukk",
      "bizonytalan",
      "tanacs",
      "kombinalt",
      "front",
      "felulet",
      "natur",
    ])
  ) {
    return null;
  }
  return text.trim();
}
