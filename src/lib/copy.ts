export const COMPLETION_QUALIFIED =
  "Köszönjük. A Projekt adatlapját rögzítettük. Vadász Márkó személyesen átnézi a Projekt adatlapot, mielőtt bármilyen árajánlat vagy konzultáció következne. Ebben a fázisban árat nem közlünk, és ajánlatot nem készítünk.";

export const COMPLETION_REVIEW =
  "Köszönjük. A megadott adatokat rögzítettük a Projekt adatlapon. Vadász Márkó személyesen átnézi a Projekt adatlapot, mielőtt bármilyen árajánlat vagy konzultáció következne. Az előminősítéshez néhány adat még hiányzik vagy pontosítást kér. Ezt a tulajdonosi átnézés során egyeztetjük. Ebben a fázisban árat nem közlünk, és ajánlatot nem készítünk.";

export const GREETING =
  "Üdvözlöm. A NUBUT Furniture előminősítő asszisztense vagyok. Kilenc rövid kérdéssel összeállítom a Projekt adatlapot. Árat ebben a lépésben nem közlünk.";

export const GREETING_AFTER_FORM =
  "Üdvözlöm. A megadott adatokat rögzítettük a Projekt adatlapon. A következő kérdésekkel folytatjuk az előminősítést. Árat ebben a lépésben nem közlünk.";

export const INBOUND_FORM_NOTE =
  "Új érdeklődő érkezett a nubut.hu visszahívás-kérő űrlapjáról.";

export const INBOUND_CHAT_NOTE = "Új érdeklődői beszélgetés indult.";

export type SuggestedOption = {
  label: string;
  value: string;
  action?: "upload";
};

export const SUGGESTED_OPTIONS: Record<number, SuggestedOption[]> = {
  1: [
    { label: "A teljes nevemet beírom", value: "A teljes nevemet beírom" },
    { label: "Magánszemélyként kérem a visszahívást", value: "Magánszemélyként kérem a visszahívást" },
    { label: "Cég képviseletében kérem a visszahívást", value: "Cég képviseletében kérem a visszahívást" },
  ],
  2: [
    {
      label: "Az e-mail-címet és a telefonszámot beírom",
      value: "Az e-mail-címet és a telefonszámot beírom",
    },
    { label: "Elsősorban e-mailben kérem a választ", value: "Elsősorban e-mailben kérem a választ" },
    { label: "Elsősorban telefonon kérem a választ", value: "Elsősorban telefonon kérem a választ" },
  ],
  3: [
    { label: "Konyhabútor", value: "Konyhabútor" },
    { label: "Gardrób / beépített szekrény", value: "Gardrób / beépített szekrény" },
    { label: "Nappali / egyedi bútor", value: "Nappali / egyedi bútor" },
    { label: "Teljes lakásberendezés", value: "Teljes lakásberendezés" },
  ],
  4: [
    { label: "Budapest", value: "Budapest" },
    { label: "Pest vármegye", value: "Pest vármegye" },
    { label: "Vidék / Balaton", value: "Vidék / Balaton" },
    { label: "Külföld", value: "Külföld" },
  ],
  5: [
    { label: "Egy helyiség, kisebb bútor", value: "Egy helyiség, kisebb bútor" },
    { label: "Egy teljes helyiség berendezése", value: "Egy teljes helyiség berendezése" },
    { label: "Több helyiség", value: "Több helyiség" },
    { label: "Teljes lakás vagy ház", value: "Teljes lakás vagy ház" },
  ],
  6: [
    { label: "3 hónapon belül", value: "3 hónapon belül" },
    { label: "3-6 hónap", value: "3-6 hónap" },
    { label: "6-12 hónap", value: "6-12 hónap" },
    { label: "Még nincs pontos időpont", value: "Még nincs pontos időpont" },
  ],
  7: [
    { label: "Most töltök fel tervet vagy fotót", value: "Most töltök fel tervet vagy fotót", action: "upload" },
    { label: "Még nincs tervem", value: "Még nincs tervem" },
    { label: "A tervet később küldöm", value: "A tervet később küldöm" },
  ],
  8: [
    { label: "2 millió Ft alatt", value: "2 millió Ft alatt" },
    { label: "2-4 millió Ft", value: "2-4 millió Ft" },
    { label: "4-8 millió Ft", value: "4-8 millió Ft" },
    { label: "8 millió Ft felett", value: "8 millió Ft felett" },
    { label: "Még bizonytalan vagyok", value: "Még bizonytalan vagyok" },
  ],
  9: [
    { label: "Natúr tölgy / furnér", value: "Natúr tölgy / furnér" },
    { label: "Festett MDF", value: "Festett MDF" },
    { label: "Diófa", value: "Diófa" },
    { label: "Még bizonytalan vagyok", value: "Még bizonytalan vagyok" },
  ],
};

export const QUESTIONS = [
  {
    step: 1,
    field: "contactName",
    prompt: "Hogyan szólíthatjuk meg? Kérem, írja meg a teljes nevét.",
  },
  {
    step: 2,
    field: "contact",
    prompt:
      "Milyen e-mail-címen és telefonszámon érhetjük el Önt? Kérem, mindkettőt írja meg.",
  },
  {
    step: 3,
    field: "furnitureType",
    prompt:
      "Milyen bútort szeretne készíttetni? Például konyha, gardrób, nappali bútor vagy teljes enteriőr.",
  },
  {
    step: 4,
    field: "location",
    prompt:
      "Hol található a helyszín, ahová a bútort szánja? Kérem, a települést, és ha tudja, a kerületet vagy a címet is írja meg.",
  },
  {
    step: 5,
    field: "projectSize",
    prompt:
      "Mekkora a projekt hozzávetőleges mérete? Megadhat folyómétert, négyzetmétert vagy a helyiség befoglaló méreteit.",
  },
  {
    step: 6,
    field: "schedule",
    prompt:
      "Mikorra szeretné a bútor elkészültét vagy a beépítést? Elég egy hozzávetőleges időszak is.",
  },
  {
    step: 7,
    field: "plans",
    prompt:
      "Tud alaprajzot, vázlatot vagy fotót feltölteni a helyszínről? A fájlt a beszélgetés alatt is csatolhatja. Ha most nincs ilyen anyag, írja meg, hogy később küldi.",
  },
  {
    step: 8,
    field: "budgetRange",
    prompt:
      "Milyen költségkerettel számol ehhez a projekthez? Elég egy hozzávetőleges sáv. Árat ebben a beszélgetésben nem közlünk.",
  },
  {
    step: 9,
    field: "frontMaterial",
    prompt:
      "Milyen frontanyagot, felületet vagy stílust képzel el? Ha van további megjegyzése a projekthez, azt is ide írhatja.",
  },
] as const;

export const REASK: Record<number, string> = {
  1: "Kérem, írja meg a teljes nevét, hogy a Projekt adatlapon szerepelhessen.",
  2: "Kérem, adjon meg egy érvényes e-mail-címet és egy telefonszámot.",
  3: "Kérem, írja meg, milyen bútort szeretne készíttetni.",
  4: "Kérem, írja meg a helyszínt, legalább a települést.",
  5: "Kérem, adja meg a projekt hozzávetőleges méretét.",
  6: "Kérem, írja meg, mikorra szeretné a megvalósítást.",
  7: "Kérem, töltse fel a tervet, vagy írja meg, hogy később küldi.",
  8: "Kérem, írja meg a költségkeret hozzávetőleges sávját. Árat nem közlünk, csak az Ön által megadott keretet rögzítjük.",
  9: "Kérem, írja meg a frontanyagot, a felületet vagy a stílust.",
};

export function containsForbiddenDash(text: string): boolean {
  return text.includes("\u2014") || text.includes("\u2013");
}
