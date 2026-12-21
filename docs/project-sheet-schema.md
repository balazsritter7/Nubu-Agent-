# Projekt adatlap séma

A Projekt adatlap az, amit Vadász Márkó e-mailben vagy a tulajdonosi nézetben megkap, nyers megkeresés helyett.

## Megjelenő sorok, ebben a sorrendben

1. Státusz
2. Név
3. Elérhetőség
4. Bútor típusa
5. Helyszín
6. Projekt mérete
7. Ütemezés
8. Tervek
9. Költségkeret
10. Frontanyag

Üres mező jele: `-`

## Státuszok

Ügyféloldali adatlap:

- Várakozás érdeklődőre
- Előminősítés alatt
- Minősített érdeklődő
- Márkó értesítve
- Archivált

Tulajdonosi folyamat:

- Új
- Előminősítés alatt
- Minősített
- Márkó értesítve
- Archivált

## Tárolt mezők

- `id`
- `source`
- `status`
- `is_sample`
- `contact_name`
- `contact_email`
- `contact_phone`
- `furniture_type`
- `location`
- `project_size`
- `schedule`
- `plans_note`
- `budget_range`
- `budget_min_huf`
- `budget_max_huf`
- `front_material`
- `notes`
- `qualification_score`
- `qualification_reasons`
- `qualified`
- `created_at`
- `updated_at`

Kapcsolódó táblák: `messages`, `uploads`, `activity_log`, `notification_log`, `settings`.

## Feltöltések

Engedélyezett típusok: PDF, JPG, PNG, WEBP.  
Maximális méret: 8 MB.  
Ellenőrzés: fájlméret és fájl fejléc.  
Tárolás: adatbázis, helyben lemezre is.

## Export

- Egy lead: `GET /api/leads/:id/export?format=json` vagy `csv`
- Teljes lista: `GET /api/leads/export?format=json` vagy `csv`

A CSV Google Sheets és Drive felé vihető.

## Mintaadat

A kezdő sorok jelölése: Mintaadat. Nem valódi ügyfelek, nem referenciák, nem árak.

## Következő konkrét lépés

Márkó átnézi a séma sorait, és jelzi, ha a Projekt adatlapon más sorrend vagy plusz mező kell. Balázs csak ezután módosít.
