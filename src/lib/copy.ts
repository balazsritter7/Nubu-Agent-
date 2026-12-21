export const COMPLETION_QUALIFIED =
  "Köszönjük. A Projekt adatlapját rögzítettük. Vadász Márkó személyesen átnézi a Projekt adatlapot, mielőtt bármilyen árajánlat vagy konzultáció következne. Ebben a fázisban árat nem közlünk, és ajánlatot nem készítünk.";

export const COMPLETION_REVIEW =
  "Köszönjük. A megadott adatokat rögzítettük a Projekt adatlapon. Vadász Márkó személyesen átnézi a Projekt adatlapot, mielőtt bármilyen árajánlat vagy konzultáció következne. Az előminősítéshez néhány adat még hiányzik vagy pontosítást kér. Ezt a tulajdonosi átnézés során egyeztetjük. Ebben a fázisban árat nem közlünk, és ajánlatot nem készítünk.";

export const GREETING =
  "Üdvözlöm. A NUBUT Furniture előminősítő asszisztense vagyok. Kilenc rövid kérdéssel összeállítom a Projekt adatlapot. Árat ebben a lépésben nem közlünk.";

export const INBOUND_FORM_NOTE =
  "Új érdeklődő érkezett a nubut.hu visszahívás-kérő űrlapjáról.";

export const INBOUND_CHAT_NOTE = "Új érdeklődői beszélgetés indult.";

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
