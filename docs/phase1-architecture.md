# NUBUT AI Sales Agent, 1. fázis architektúra

Tulajdonos: Vadász Márkó  
Cég: NUBUT Furniture  
Csomag: lead fogadás és előminősítés  
Árajánlat ebben a fázisban nincs.

## Adatfolyam

1. Az érdeklődő a nubut.hu visszahívás-kérő űrlapjáról, céges e-mailből, n8n-ből vagy a webes előminősítő beszélgetésből érkezik.
2. A rendszer magyar, magázódó kérdésekkel kitölti a Projekt adatlapot.
3. A tervek, alaprajzok, vázlatok és fotók tartós tárhelyre kerülnek, ellenőrzött fájltípussal.
4. A minősítő motor pontozza a leadet a beállított szabályok szerint.
5. Minősített leadnél értesítési napló készül, és ha van webhook vagy SMTP, a rendszer kézbesít is.
6. Vadász Márkó a tulajdonosi nézetben személyesen átnézi a Projekt adatlapot. Ajánlat csak későbbi fázisban, jóváhagyással készülhet.

## Komponensek

- Ügyféloldali felület: `/`
- Tulajdonosi nézet: `/tulajdonos`
- Webhook: `POST /api/webhooks/lead`
- Lead API: `GET/POST/PATCH /api/leads`, `GET /api/leads/:id`, `POST /api/leads/:id/uploads`, `GET /api/leads/:id/export`
- Szabályok: `GET/PUT /api/settings/qualification`
- Adatbázis: helyben PGlite vagy fájlalapú tartós tárolás, publikálva Postgres
- n8n: `n8n/nubut-phase1-lead-intake.json`

## Márkótól szükséges hozzáférések

- nubut.hu űrlap webhook bekötése: [kitöltendő]
- Céges e-mail, Gmail vagy IMAP: [kitöltendő]
- Google fiók Drive és Sheets jogosultsággal: [kitöltendő]
- Költségkeret alsó határa: [kitöltendő]
- Kiszolgálási terület: [kitöltendő]
- Minimális átfutás: [kitöltendő]
- Első csatorna, e-mail vagy weboldali chat: [kitöltendő]
- n8n hosztolás, fizetős vagy self-hosted, és a költségviselő: [kitöltendő]

Nyilvános elérhetőségek a nubut.hu oldalon: `vadaszmarko@nubut.hu`, `+36 30 695 1205`.

## SPF, DKIM, DMARC ellenőrzőlista

- [ ] A küldő domain SPF rekordja tartalmazza a tényleges küldő szolgáltatást.
- [ ] A DKIM kulcs aktív, és a DNS-ben publikálva van.
- [ ] A DMARC rekord létezik, legalább `p=none` riportálással, később szigorítható.
- [ ] A From cím a saját domainen van, nem freemail alias.
- [ ] Próba levél megy Márkó címére, és nem spam mappába érkezik.
- [ ] Az n8n és az alkalmazás SMTP adatai nincsenek a repóban.

## Self-hosted n8n

- Mindig elérhető példány kell. A korábbi trial lejárt.
- Ajánlott: saját VPS vagy meglévő szerver, HTTPS, napi mentés, külön adatvolume.
- Környezeti változók: `NUBUT_APP_URL`, `NUBUT_WEBHOOK_TOKEN`, `OPENAI_API_KEY`.
- A workflow import után inaktív marad, amíg a hitelesítő adatok nincsenek bekötve.
- Hibaág: Error Trigger, napló, e-mail Márkónak.
- Emberi ellenőrzési pont: minősítés után Márkó nézi át a lapot. A workflow nem küld ajánlatot.

## Következő konkrét lépés

1. Balázs: a hiányzó üzleti szabályok egyeztetése Márkóval, a `[kitöltendő]` mezők kitöltése.
2. Márkó: web, e-mail és Google hozzáférések átadása.
3. Balázs: n8n példány és SPF/DKIM/DMARC ellenőrzés.
4. Közös: egy élő próbalead végigvitele a tulajdonosi nézetig.
