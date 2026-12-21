import { sqlBooted as sql } from "./db";
import { hashToken, newAccessToken, newId } from "./ids";
import { DEFAULT_SETTINGS } from "./qualification";

export async function seedIfNeeded(): Promise<void> {
  const settings = await sql("select key from settings where key = $1", ["qualification"]);
  if (settings.length === 0) {
    await sql("insert into settings (key, value) values ($1, $2::jsonb)", [
      "qualification",
      JSON.stringify(DEFAULT_SETTINGS),
    ]);
  }

  const existing = await sql<{ count: string | number }>(
    "select count(*)::int as count from leads where is_sample = true",
  );
  if (Number(existing[0]?.count ?? 0) > 0) {
    await rotatePredictableSampleTokens();
    return;
  }

  const samples = [
    {
      id: "sample_waiting",
      status: "waiting",
      name: null,
      email: null,
      phone: null,
      furniture: null,
      location: null,
      size: null,
      schedule: null,
      budget: null,
      front: null,
      note: "Mintaadat: új, még meg nem válaszolt megkeresés.",
      step: 0,
      qualified: false,
      score: 0,
    },
    {
      id: "sample_qualified",
      status: "notified",
      name: "Minta Érdeklődő",
      email: "minta@example.com",
      phone: "+36 30 000 0000",
      furniture: "Konyha",
      location: "Mintahelyszín, [kitöltendő]",
      size: "kb. 4 folyóméter",
      schedule: "2027 tavasz",
      budget: "Az érdeklődő által megadott minta sáv, nem NUBUT ár.",
      front: "Tölgy furnér, matt felület",
      note: "Mintaadat: teljes Projekt adatlap, kitalált ügyfél nélkül.",
      step: 10,
      qualified: true,
      score: 90,
    },
    {
      id: "sample_archived",
      status: "archived",
      name: "Minta Archivált",
      email: "archiv@example.com",
      phone: "+36 20 000 0000",
      furniture: "Gardrób",
      location: "Mintahelyszín",
      size: "kb. 3 méter",
      schedule: "egyeztetés alatt",
      budget: "Az érdeklődő nem adott meg számszerű sávot.",
      front: "Festett front",
      note: "Mintaadat: archivált sor a szűrők kipróbálásához.",
      step: 10,
      qualified: false,
      score: 40,
    },
  ];

  for (const sample of samples) {
    await sql(
      `insert into leads (
        id, access_token_hash, source, environment, status, is_sample,
        contact_name, contact_email, contact_phone, furniture_type, location,
        project_size, schedule, budget_range, front_material, notes,
        current_step, qualification_score, qualified, inbound_note, plans_note
      ) values (
        $1,$2,$3,$4,$5,true,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20
      )`,
      [
        sample.id,
        hashToken(newAccessToken()),
        "mintaadat",
        "local",
        sample.status,
        sample.name,
        sample.email,
        sample.phone,
        sample.furniture,
        sample.location,
        sample.size,
        sample.schedule,
        sample.budget,
        sample.front,
        sample.note,
        sample.step,
        sample.score,
        sample.qualified,
        "Mintaadat",
        sample.id === "sample_qualified" ? "Mintaadat: nincs valódi tervfájl." : null,
      ],
    );
    await sql(
      `insert into activity_log (id, lead_id, kind, message, payload)
       values ($1, $2, $3, $4, $5::jsonb)`,
      [newId("act"), sample.id, "sample", "Mintaadat lead betöltve.", JSON.stringify({ sample: true })],
    );
  }

  await sql(
    `insert into notification_log (id, lead_id, channel, target, status, detail)
     values ($1, $2, $3, $4, $5, $6)`,
    [
      "ntf_sample_qualified",
      "sample_qualified",
      "dashboard",
      "Tulajdonosi nézet",
      "recorded",
      "Mintaadat: értesítési naplóbejegyzés, valódi kézbesítés nélkül.",
    ],
  );
}

async function rotatePredictableSampleTokens(): Promise<void> {
  const samples = await sql<{ id: string; access_token_hash: string }>(
    "select id, access_token_hash from leads where is_sample = true",
  );
  for (const sample of samples) {
    if (sample.access_token_hash !== hashToken(`sample-${sample.id}`)) continue;
    await sql("update leads set access_token_hash = $1 where id = $2", [
      hashToken(newAccessToken()),
      sample.id,
    ]);
  }
}
