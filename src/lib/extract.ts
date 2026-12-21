const EMAIL_RE = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i;
const PHONE_RE = /(?:\+36|06)[\s/-]?\d{1,2}[\s/-]?\d{3}[\s/-]?\d{3,4}|\+?\d[\d\s/-]{7,}\d/;

export function extractEmail(text: string): string | null {
  const match = text.match(EMAIL_RE);
  return match ? match[0].toLowerCase() : null;
}

export function extractPhone(text: string): string | null {
  const match = text.match(PHONE_RE);
  if (!match) return null;
  return match[0].replace(/\s+/g, " ").trim();
}

export function cleanAnswer(text: string): string {
  return text.replace(/\s+/g, " ").trim();
}

export function looksLikeSkipPlans(text: string): boolean {
  const value = text.toLowerCase();
  return (
    value.includes("később") ||
    value.includes("nincs") ||
    value.includes("nem tudok") ||
    value.includes("most nem")
  );
}

export function normalizeFurnitureType(text: string): string {
  const value = text.toLowerCase();
  if (value.includes("konyha")) return "Konyhabútor";
  if (value.includes("gardrób") || value.includes("gardrob")) return "Gardrób / beépített szekrény";
  if (value.includes("nappali") || value.includes("fürdő") || value.includes("furdo")) {
    return "Nappali / fürdőszoba bútor";
  }
  if (
    value.includes("üzleti") ||
    value.includes("uzleti") ||
    value.includes("iroda") ||
    value.includes("irodai")
  ) {
    return "Üzleti / irodai enteriőr";
  }
  if (
    value.includes("lakásberendez") ||
    value.includes("lakasberendez") ||
    value.includes("teljes lakás") ||
    value.includes("teljes lakas") ||
    value.includes("teljes")
  ) {
    return "Teljes lakásberendezés";
  }
  return cleanAnswer(text);
}
