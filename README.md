# NUBUT AI Sales Agent, 1. fázis

Lead fogadás és előminősítés a NUBUT Furniture számára. Tulajdonos: Vadász Márkó.

Ebben a fázisban a rendszer nem becsül árat, és nem készít ajánlatot. Minden Projekt adatlapot Vadász Márkó néz át.

## Indítás

```bash
npm install
npm run dev
```

Az alkalmazás a `http://127.0.0.1:43123` címen fut.

- Ügyféloldal: `/`. A visszahívás-kérő űrlap elküldése után az előminősítés indul, a Projekt adatlap a megadott névvel és elérhetőséggel töltődik.
- Tulajdonosi nézet: `/tulajdonos`

Külső modellkulcs nélkül a beszélgetés determinisztikus magyar motorral működik. Ha van `OPENAI_API_KEY`, a válaszok élő modellre váltanak. Hiányzó kulcs nem akadályozza az indulást.

## Ellenőrzés

```bash
npm test
npm run check:copy
npm run build
```

## Dokumentumok

- `docs/phase1-architecture.md`
- `docs/qualification-questions.md`
- `docs/project-sheet-schema.md`
- `n8n/nubut-phase1-lead-intake.json`

## Környezeti változók

Soha ne kerüljenek a kódba.

- `OPENAI_API_KEY`, `OPENAI_BASE_URL`, `OPENAI_MODEL`
- `NUBUT_WEBHOOK_TOKEN`
- `NOTIFY_WEBHOOK_URL`, `NOTIFY_EMAIL`
- `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`
- `DATABASE_URL` publikált környezetben

A hiányzó üzleti szabályok jelölése: `[kitöltendő]`.
