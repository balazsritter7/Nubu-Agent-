export const COMPLETION_QUALIFIED =
  "Köszönjük. A Projekt adatlapja elkészült, a státusz Előminősítve. A következő lépésben a strukturált ártábla alapján összeállítjuk a kalkulációt. Az ajánlat csak Vadász Márkó jóváhagyása után léphet tovább.";

export const COMPLETION_REVIEW =
  "Köszönjük. A megadott adatokat rögzítettük a Projekt adatlapon. Néhány adat még hiányzik, ezért a kalkuláció még nem nyílik meg.";

export const GREETING =
  "Üdvözöljük a NUBUT Furniture-nél. Örömmel segítünk egyedi bútora megtervezésében. Tíz rövid kérdést teszek fel. Elsőként megkérdezhetem, milyen néven szólíthatjuk?";

export const GREETING_CONTINUE =
  "Üdvözöljük újra. A már megadott adatok szerepelnek a Projekt adatlapon. Folytassuk a következő kérdéssel.";

export const INBOUND_FORM_NOTE =
  "Új érdeklődő érkezett a nubut.hu visszahívás-kérő űrlapjáról.";

export const INBOUND_CHAT_NOTE = "Új érdeklődő érkezett a nubut.hu űrlapjáról.";

export type SuggestedOption = {
  label: string;
  value: string;
  action?: "upload" | "focus";
  placeholder?: string;
};

export const SUGGESTED_OPTIONS: Record<number, SuggestedOption[]> = {
  1: [
    {
      label: "A nevemet beírom",
      value: "",
      action: "focus",
      placeholder: "Írja meg a nevét",
    },
    {
      label: "Inkább cégnévvel jelentkezem",
      value: "",
      action: "focus",
      placeholder: "Írja meg a cég nevét",
    },
  ],
  2: [
    {
      label: "Telefonszámot írok",
      value: "",
      action: "focus",
      placeholder: "Írja meg a telefonszámát",
    },
    {
      label: "Példa: +36 30 123 4567",
      value: "",
      action: "focus",
      placeholder: "Írja meg a telefonszámát",
    },
  ],
  3: [
    {
      label: "E-mail-címet írok",
      value: "",
      action: "focus",
      placeholder: "Írja meg az e-mail-címét",
    },
    {
      label: "Példa: nev@pelda.hu",
      value: "",
      action: "focus",
      placeholder: "Írja meg az e-mail-címét",
    },
  ],
  4: [
    { label: "Konyhabútor", value: "Konyhabútor" },
    { label: "Gardrób / beépített szekrény", value: "Gardrób / beépített szekrény" },
    { label: "Teljes lakásberendezés", value: "Teljes lakásberendezés" },
    { label: "Nappali / fürdőszoba bútor", value: "Nappali / fürdőszoba bútor" },
    { label: "Üzleti / irodai enteriőr", value: "Üzleti / irodai enteriőr" },
  ],
  5: [
    { label: "Budapest", value: "Budapest" },
    { label: "Pest vármegye", value: "Pest vármegye" },
    { label: "Balaton / Dunántúl", value: "Balaton / Dunántúl" },
    { label: "Kelet-Magyarország", value: "Kelet-Magyarország" },
    { label: "Külföld", value: "Külföld" },
  ],
  6: [
    { label: "Egy kisebb bútor (1 helyiség)", value: "Egy kisebb bútor (1 helyiség)" },
    { label: "Közepes projekt (konyha vagy több bútor)", value: "Közepes projekt (konyha vagy több bútor)" },
    { label: "Teljes lakás / ház berendezése", value: "Teljes lakás / ház berendezése" },
    { label: "Üzleti / vendéglátó tér", value: "Üzleti / vendéglátó tér" },
  ],
  7: [
    { label: "1-2 hónapon belül", value: "1-2 hónapon belül" },
    { label: "3-6 hónapon belül", value: "3-6 hónapon belül" },
    { label: "Fél éven túl / tervezés alatt", value: "Fél éven túl / tervezés alatt" },
    { label: "Még rugalmas", value: "Még rugalmas" },
  ],
  8: [
    { label: "Most töltök fel tervet vagy fotót", value: "Most töltök fel tervet vagy fotót", action: "upload" },
    { label: "Van már alaprajzom / belsőépítész tervem", value: "Van már alaprajzom / belsőépítész tervem" },
    { label: "Még nincs tervem, csak elképzelésem", value: "Még nincs tervem, csak elképzelésem" },
  ],
  9: [
    { label: "2 millió Ft alatt", value: "2 millió Ft alatt" },
    { label: "2-4 millió Ft", value: "2-4 millió Ft" },
    { label: "4-8 millió Ft", value: "4-8 millió Ft" },
    { label: "8 millió Ft felett", value: "8 millió Ft felett" },
    { label: "Még nincs pontos keretem", value: "Még nincs pontos keretem" },
  ],
  10: [
    { label: "Natúr tölgy / furnér", value: "Natúr tölgy / furnér" },
    { label: "Diófa", value: "Diófa" },
    { label: "Festett matt MDF", value: "Festett matt MDF" },
    { label: "Kombinált fa és egyszínű front", value: "Kombinált fa és egyszínű front" },
    { label: "Még bizonytalan vagyok, tanácsot kérek", value: "Még bizonytalan vagyok, tanácsot kérek" },
  ],
};

export const QUESTIONS = [
  {
    step: 1,
    field: "contactName",
    prompt: "Elsőként megkérdezhetem, milyen néven szólíthatjuk?",
  },
  {
    step: 2,
    field: "contactPhone",
    prompt:
      "Milyen telefonszámon érhetjük el Önt? Kérem, érvényes magyar vagy nemzetközi telefonszámot írjon, például +36 30 123 4567.",
  },
  {
    step: 3,
    field: "contactEmail",
    prompt:
      "Milyen e-mail-címen érhetjük el Önt? Kérem, érvényes e-mail-címet írjon, például nev@pelda.hu.",
  },
  {
    step: 4,
    field: "furnitureType",
    prompt:
      "Milyen bútort szeretne készíttetni? Választhat a felkínált lehetőségek közül, vagy megírhatja saját szavaival.",
  },
  {
    step: 5,
    field: "location",
    prompt:
      "Hol található a helyszín, ahová a bútort szánja? Kérem, a települést is írja meg, ha tudja.",
  },
  {
    step: 6,
    field: "projectSize",
    prompt:
      "Mekkora a projekt hozzávetőleges mérete? Választhat a lehetőségek közül, vagy megadhat méretet is.",
  },
  {
    step: 7,
    field: "schedule",
    prompt:
      "Mikorra szeretné a bútor elkészültét vagy a beépítést? Elég egy hozzávetőleges időszak is.",
  },
  {
    step: 8,
    field: "plans",
    prompt:
      "Tud alaprajzot, vázlatot vagy fotót feltölteni a helyszínről? A fájlt itt is csatolhatja. Ha most nincs ilyen anyag, azt is megírhatja.",
  },
  {
    step: 9,
    field: "budgetRange",
    prompt:
      "Milyen költségkerettel számol ehhez a projekthez? Elég egy hozzávetőleges sáv. Árat ebben a beszélgetésben nem közlünk.",
  },
  {
    step: 10,
    field: "frontMaterial",
    prompt:
      "Milyen frontanyagot, felületet vagy stílust képzel el? Ha bizonytalan, azt is jelezheti.",
  },
] as const;

export const REASK: Record<number, string> = {
  1: "Kérem, valódi nevet vagy cégnevet írjon, például Kovács Anna. Számot vagy értelmetlen szöveget nem tudok rögzíteni.",
  2: "Kérem, érvényes telefonszámot írjon, például +36 30 123 4567 vagy 06 30 123 4567. E-mail-cím, rövid szám vagy értelmetlen szöveg nem elég.",
  3: "Kérem, érvényes e-mail-címet írjon, például nev@pelda.hu. Telefonszám, rövid szám vagy értelmetlen szöveg nem elég.",
  4: "Kérem, válasszon a felkínált bútortípusok közül, vagy írja meg saját szavaival, milyen bútort szeretne.",
  5: "Kérem, létező települést vagy térséget írjon, például Győr, Budapest vagy Nagykovácsi. Puszta számot vagy kitalált szót nem tudok helyszínként rögzíteni.",
  6: "Kérem, válasszon a felkínált méretek közül, vagy adjon meg valós méretet, például folyómétert vagy helyiséget.",
  7: "Kérem, valós ütemezést írjon, például hónapot, évszakot, vagy hogy még rugalmas.",
  8: "Kérem, töltse fel a tervet vagy a fotót, vagy írja meg, hogy van terve, illetve hogy még nincs.",
  9: "Kérem, a költségkeret sávját írja meg, például 4-8 millió Ft, vagy hogy még nincs pontos kerete. Árat nem közlünk.",
  10: "Kérem, valós frontanyagot vagy stílust írjon, például tölgy, dió vagy festett MDF. Ha bizonytalan, azt is jelezheti.",
};

export function containsForbiddenDash(text: string): boolean {
  return text.includes("\u2014");
}
