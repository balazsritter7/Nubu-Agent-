import { describe, expect, it } from "vitest";
import { COMPLETION_QUALIFIED, GREETING, QUESTIONS, SUGGESTED_OPTIONS, containsForbiddenDash } from "../src/lib/copy";
import { answerQuestion, conversationState, startConversation } from "../src/lib/conversation";
import { parseBudgetHuf, qualifyLead, DEFAULT_SETTINGS } from "../src/lib/qualification";
import { validateUpload } from "../src/lib/uploads";
import { ingestWebhookLead, normalizeInbound, webhookAuthorized } from "../src/lib/webhook";
import { listNotifications, getLead } from "../src/lib/leads";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { defaultQuoteLines, quoteTotals } from "../src/lib/pricing";
import { approveQuote, bookConsultation, journeyPayload, saveQuote, setJourneyPhase } from "../src/lib/journey";
import {
  buildConsultationIcs,
  googleCalendarUrl,
  outlookCalendarUrl,
} from "../src/lib/calendar-links";
import { buildQuotePdf, quotePdfFilename } from "../src/lib/quote-pdf";
import { sheetFromLead } from "../src/lib/sheet";

describe("Phase 1 copy and qualification", () => {
  it("keeps the ten formal questions and never uses an em dash", () => {
    expect(QUESTIONS).toHaveLength(10);
    expect(GREETING).toContain("Tíz rövid kérdést");
    for (const question of QUESTIONS) {
      expect(SUGGESTED_OPTIONS[question.step]?.length ?? 0).toBeGreaterThan(1);
      for (const option of SUGGESTED_OPTIONS[question.step]) {
        expect(containsForbiddenDash(option.label)).toBe(false);
      }
    }
    for (const question of QUESTIONS) {
      expect(containsForbiddenDash(question.prompt)).toBe(false);
      expect(question.prompt.includes("Ön") || question.prompt.includes("Kérem") || question.prompt.includes("írja") || question.prompt.includes("adja") || question.prompt.includes("Tud") || question.prompt.includes("Milyen") || question.prompt.includes("Hol") || question.prompt.includes("Mekkora") || question.prompt.includes("Mikorra") || question.prompt.includes("megkérdezhetem")).toBe(true);
    }
    expect(containsForbiddenDash(COMPLETION_QUALIFIED)).toBe(false);
    expect(COMPLETION_QUALIFIED).toContain("Előminősítve");
    expect(COMPLETION_QUALIFIED).toContain("Vadász Márkó");
    expect(COMPLETION_QUALIFIED.toLowerCase()).not.toContain("ft");
    expect(containsForbiddenDash(GREETING)).toBe(false);
    expect(GREETING).toContain("milyen néven szólíthatjuk");
  });

  it("parses a stated budget band without inventing a NUBUT price", () => {
    expect(parseBudgetHuf("3 millió forint körül")).toEqual({ min: 3000000, max: 3000000 });
    expect(parseBudgetHuf("2-4 millió")).toEqual({ min: 2000000, max: 4000000 });
  });

  it("does not exclude a complete lead while business rules are still kitöltendő", () => {
    const result = qualifyLead(
      {
        contactName: "Teszt Elek",
        contactEmail: "teszt@example.com",
        contactPhone: "+36 30 111 2233",
        furnitureType: "Konyhabútor",
        location: "Budapest",
        projectSize: "4 folyóméter",
        schedule: "2027 tavasz",
        budgetRange: "3 millió",
        budgetMaxHuf: 3000000,
        frontMaterial: "tölgy furnér",
        plansNote: "később küldöm",
      },
      DEFAULT_SETTINGS,
      0,
    );
    expect(result.qualified).toBe(true);
  });

  it("rejects a non-image disguised as a plan", () => {
    expect(() => validateUpload("terv.pdf", Buffer.from("not-a-pdf"))).toThrow();
    const pdf = validateUpload("alaprajz.pdf", Buffer.from("%PDF-1.4 sample"));
    expect(pdf.mimeType).toBe("application/pdf");
  });
});

describe("Phase 1 conversation and webhook", () => {
  it("completes the ten-question flow, stores the sheet, and logs a notification", async () => {
    const started = await startConversation({ source: "test", environment: "local" });
    const opening = await conversationState(started.lead.id);
    expect(started.lead.currentStep).toBe(1);
    expect(opening?.messages.some((message) => message.body.includes("milyen néven szólíthatjuk"))).toBe(true);
    const answers = [
      "Kovács Anna",
      "+36 30 123 4567",
      "anna@example.com",
      "Egyedi konyhabútor",
      "Budapest, II. kerület",
      "4,2 folyóméter",
      "2027 tavasz",
      "A tervet később küldöm",
      "3 millió forintos keret",
      "Tölgy furnér, matt felület",
    ];
    let lead = started.lead;
    for (const answer of answers) {
      lead = await answerQuestion(started.lead.id, answer);
    }
    const stored = await getLead(started.lead.id);
    expect(stored?.contactName).toBe("Kovács Anna");
    expect(stored?.furnitureType).toBe("Konyhabútor");
    expect(stored?.qualified).toBe(true);
    expect(stored?.status).toBe("prequalified");
    const notifications = await listNotifications(started.lead.id);
    expect(notifications.length).toBeGreaterThan(0);
    expect(lead.currentStep).toBe(11);
  });

  it("starts the chat at the name question and accepts each suggested answer", async () => {
    const started = await startConversation({ source: "web_chat", environment: "local" });
    expect(started.lead.currentStep).toBe(1);
    const answers = [
      "Kovács Anna",
      "+36 30 123 4567",
      "anna@example.com",
      SUGGESTED_OPTIONS[4][0].value,
      SUGGESTED_OPTIONS[5][0].value,
      SUGGESTED_OPTIONS[6][0].value,
      SUGGESTED_OPTIONS[7][0].value,
      SUGGESTED_OPTIONS[8][2].value,
      SUGGESTED_OPTIONS[9][1].value,
      SUGGESTED_OPTIONS[10][0].value,
    ];
    let lead = started.lead;
    for (const answer of answers) {
      lead = await answerQuestion(started.lead.id, answer);
    }
    const finished = await getLead(started.lead.id);
    expect(finished?.contactName).toBe("Kovács Anna");
    expect(finished?.contactPhone).toBe("+36 30 123 4567");
    expect(finished?.contactEmail).toBe("anna@example.com");
    expect(finished?.furnitureType).toBe("Konyhabútor");
    expect(finished?.location).toBe("Budapest");
    expect(finished?.plansNote).toBe("Még nincs tervem, csak elképzelésem");
    expect(finished?.frontMaterial).toBe("Natúr tölgy / furnér");
    expect(lead.currentStep).toBe(11);
    const finishedState = await conversationState(started.lead.id);
    expect(finishedState?.sheet.status).toBe("Előminősítve");
    expect(finishedState?.journey?.phase).toBe(2);
  });

  it("does not complete intake until both phone and email are stored", async () => {
    const started = await startConversation({ source: "web_chat", environment: "local" });
    await answerQuestion(started.lead.id, "Szabó Péter");
    const afterPhone = await answerQuestion(started.lead.id, "+36 20 555 4444");
    expect(afterPhone.contactPhone).toBe("+36 20 555 4444");
    expect(afterPhone.contactEmail).toBeNull();
    expect(afterPhone.currentStep).toBe(3);
    const incomplete = await conversationState(started.lead.id);
    expect(incomplete?.assessmentComplete).toBe(false);
    const answers = [
      "peter@example.com",
      "Gardrób / beépített szekrény",
      "Győr",
      "Közepes projekt (konyha vagy több bútor)",
      "3-6 hónapon belül",
      "Még nincs tervem, csak elképzelésem",
      "Még nincs pontos keretem",
      "Diófa",
    ];
    for (const answer of answers) {
      await answerQuestion(started.lead.id, answer);
    }
    const finished = await conversationState(started.lead.id);
    expect(finished?.sheet.status).toBe("Előminősítve");
    expect(finished?.assessmentComplete).toBe(true);
    expect(finished?.journey?.phase).toBe(2);
  });

  it("starts qualification from the callback form with the sheet already filled", async () => {
    const started = await startConversation({
      source: "callback_form",
      environment: "local",
      prefill: {
        name: "Űrlap Teszt",
        email: "urlap@example.com",
        phone: "+36 30 777 8899",
        message: "Konyhát szeretnék",
      },
    });
    const stored = await getLead(started.lead.id);
    expect(stored?.contactName).toBe("Űrlap Teszt");
    expect(stored?.contactEmail).toBe("urlap@example.com");
    expect(stored?.currentStep).toBe(4);

    const optionAnswers = [
      SUGGESTED_OPTIONS[4][0].value,
      SUGGESTED_OPTIONS[5][0].value,
      SUGGESTED_OPTIONS[6][0].value,
      SUGGESTED_OPTIONS[7][0].value,
      SUGGESTED_OPTIONS[8][2].value,
      SUGGESTED_OPTIONS[9][1].value,
      SUGGESTED_OPTIONS[10][0].value,
    ];
    let lead = started.lead;
    for (const answer of optionAnswers) {
      lead = await answerQuestion(started.lead.id, answer);
    }
    const finished = await getLead(started.lead.id);
    expect(finished?.furnitureType).toBe("Konyhabútor");
    expect(finished?.location).toBe("Budapest");
    expect(finished?.projectSize).toBe("Egy kisebb bútor (1 helyiség)");
    expect(finished?.schedule).toBe("1-2 hónapon belül");
    expect(finished?.plansNote).toBe("Még nincs tervem, csak elképzelésem");
    expect(finished?.budgetRange).toBe("2-4 millió Ft");
    expect(finished?.frontMaterial).toBe("Natúr tölgy / furnér");
    expect(lead.currentStep).toBe(11);
  });

  it("rejects the inbound webhook when no token is configured", () => {
    const previous = process.env.NUBUT_WEBHOOK_TOKEN;
    delete process.env.NUBUT_WEBHOOK_TOKEN;
    const request = new Request("http://127.0.0.1/api/webhooks/lead", { method: "POST" });
    expect(webhookAuthorized(request)).toBe(false);
    process.env.NUBUT_WEBHOOK_TOKEN = "test-webhook-token";
    const authorized = new Request("http://127.0.0.1/api/webhooks/lead", {
      method: "POST",
      headers: { "x-nubut-webhook-token": "test-webhook-token" },
    });
    expect(webhookAuthorized(authorized)).toBe(true);
    expect(webhookAuthorized(request)).toBe(false);
    if (previous === undefined) delete process.env.NUBUT_WEBHOOK_TOKEN;
    else process.env.NUBUT_WEBHOOK_TOKEN = previous;
  });

  it("accepts a nubut.hu style webhook payload", async () => {
    const normalized = normalizeInbound({
      name: "Szabó Péter",
      email: "peter@example.com",
      phone: "+36 20 555 4444",
      furnitureType: "gardrób",
      location: "Nagykovácsi",
      projectSize: "3 méter",
      schedule: "2027. június",
      budgetRange: "2 millió",
      frontMaterial: "festett front",
      source: "nubut.hu",
    });
    expect(normalized.email).toBe("peter@example.com");
    const ingested = await ingestWebhookLead(
      {
        name: "Szabó Péter",
        email: "peter@example.com",
        phone: "+36 20 555 4444",
        furnitureType: "gardrób",
        location: "Nagykovácsi",
        projectSize: "3 méter",
        schedule: "2027. június",
        budgetRange: "2 millió",
        frontMaterial: "festett front",
        source: "nubut.hu",
      },
      "local",
    );
    expect(ingested.lead.qualified).toBe(true);
    expect(ingested.lead.status).toBe("notified");
  });

  it("rejects unrealistic answers and keeps the sheet unchanged", async () => {
    const started = await startConversation({ source: "test", environment: "local" });
    const rejectedName = await answerQuestion(started.lead.id, "23");
    expect(rejectedName.currentStep).toBe(1);
    expect(rejectedName.contactName).toBeNull();

    await answerQuestion(started.lead.id, "Kovács Anna");
    const rejectedPhone = await answerQuestion(started.lead.id, "asdf");
    expect(rejectedPhone.currentStep).toBe(2);
    expect(rejectedPhone.contactPhone).toBeNull();
    const rejectedPhoneEmail = await answerQuestion(started.lead.id, "anna@example.com");
    expect(rejectedPhoneEmail.currentStep).toBe(2);
    const rejectedShortPhone = await answerQuestion(started.lead.id, "23");
    expect(rejectedShortPhone.currentStep).toBe(2);

    await answerQuestion(started.lead.id, "+36 30 123 4567");
    const rejectedEmailPhone = await answerQuestion(started.lead.id, "+36 30 123 4567");
    expect(rejectedEmailPhone.currentStep).toBe(3);
    expect(rejectedEmailPhone.contactEmail).toBeNull();
    const rejectedEmail = await answerQuestion(started.lead.id, "23");
    expect(rejectedEmail.currentStep).toBe(3);

    await answerQuestion(started.lead.id, "anna@example.com");
    await answerQuestion(started.lead.id, "Konyhabútor");
    const rejectedLocation = await answerQuestion(started.lead.id, "23");
    expect(rejectedLocation.currentStep).toBe(5);
    expect(rejectedLocation.location).toBeNull();
    const rejectedGibberish = await answerQuestion(started.lead.id, "asdf");
    expect(rejectedGibberish.currentStep).toBe(5);
    expect(rejectedGibberish.location).toBeNull();

    const gyor = await answerQuestion(started.lead.id, "gyor");
    expect(gyor.location).toBe("Győr");
    expect(gyor.currentStep).toBe(6);
  });

  it("accepts real towns and advances the qualification", async () => {
    for (const town of ["Győr", "Budapest", "Nagykovácsi"]) {
      const started = await startConversation({
        source: "test",
        environment: "local",
        prefill: { name: "Teszt Elek", email: "teszt@example.com", phone: "+36 30 111 2233" },
      });
      await answerQuestion(started.lead.id, "Konyhabútor");
      const updated = await answerQuestion(started.lead.id, town);
      expect(updated.location).toBe(town);
      expect(updated.currentStep).toBe(6);
    }
  });

  it("does not store invalid webhook values on the project sheet", async () => {
    const ingested = await ingestWebhookLead(
      {
        name: "23",
        email: "asdf",
        phone: "12345",
        furnitureType: "asdf",
        location: "23",
        projectSize: "23",
        schedule: "asdf",
        budgetRange: "23",
        frontMaterial: "aaa",
        source: "nubut.hu",
      },
      "local",
    );
    expect(ingested.lead.contactName).toBeNull();
    expect(ingested.lead.contactEmail).toBeNull();
    expect(ingested.lead.contactPhone).toBeNull();
    expect(ingested.lead.location).toBeNull();
    expect(ingested.lead.qualified).toBe(false);
  });

  it("ships an importable n8n workflow without quote generation", () => {
    const workflow = JSON.parse(
      readFileSync("n8n/nubut-phase1-lead-intake.json", "utf8"),
    ) as { nodes: Array<{ name: string }>; connections: Record<string, unknown> };
    expect(workflow.nodes.length).toBeGreaterThan(8);
    expect(JSON.stringify(workflow).toLowerCase()).not.toContain("árajánlat készítés");
    expect(workflow.connections).toBeTruthy();
  });
});

describe("Structured calculation, follow-up and report", () => {
  it("prices a lead from the sample table and advances after approval and booking", async () => {
    const lines = defaultQuoteLines({
      furnitureType: "Konyhabútor",
      projectSize: "Közepes projekt (konyha vagy több bútor)",
      frontMaterial: "Natúr tölgy / furnér",
    });
    expect(lines).toHaveLength(5);
    const totals = quoteTotals(lines);
    expect(totals.netHuf).toBeGreaterThan(0);
    expect(totals.vatHuf).toBe(Math.round(totals.netHuf * 0.27));
    expect(totals.grossHuf).toBe(totals.netHuf + totals.vatHuf);

    const started = await startConversation({ source: "test", environment: "local" });
    for (const answer of [
      "Kovács Anna",
      "+36 30 123 4567",
      "anna@example.com",
      "Konyhabútor",
      "Budapest",
      "Közepes projekt (konyha vagy több bútor)",
      "3-6 hónapon belül",
      "Még nincs tervem, csak elképzelésem",
      "4-8 millió Ft",
      "Natúr tölgy / furnér",
    ]) {
      await answerQuestion(started.lead.id, answer);
    }

    const opened = await journeyPayload(started.lead.id);
    expect(opened?.journey.phase).toBe(2);
    expect(opened?.journey.lines.length).toBe(5);
    expect(opened?.pricingNotice).toContain("Minta árazási adatbázis");

    await saveQuote(started.lead.id, {
      lines: opened!.journey.lines.map((line) => ({ ...line, quantity: 2 })),
      checklist: { dimensions: true, materials: true, deadline: true },
    });
    await expect(
      approveQuote(started.lead.id, { dimensions: true, materials: false, deadline: true }),
    ).rejects.toThrow(/ellenőrzési/);

    const approved = await approveQuote(started.lead.id, {
      dimensions: true,
      materials: true,
      deadline: true,
    });
    expect(approved.phase).toBe(3);
    expect(approved.quoteApproved).toBe(true);

    const day = opened!.calendar.days[0].value;
    const booked = await bookConsultation(started.lead.id, day, "10:00");
    expect(booked.phase).toBe(4);
    expect(booked.booking).toEqual({ date: day, time: "10:00" });

    const report = await journeyPayload(started.lead.id);
    expect(report?.report.approvedQuotes).toBeGreaterThan(0);
    expect(report?.report.booked).toBeGreaterThan(0);
    expect(report?.report.leads.some((lead) => lead.sample && lead.name)).toBe(true);
    expect(report?.sheet.name).toBe("Kovács Anna");
    const stored = await getLead(started.lead.id);
    expect(stored?.status).toBe("booked");

    const openedEarly = await startConversation({ source: "test", environment: "local" });
    for (const answer of [
      "Kovács Anna",
      "+36 30 123 4567",
      "anna@example.com",
      "Konyhabútor",
      "Budapest",
      "Közepes projekt (konyha vagy több bútor)",
      "3-6 hónapon belül",
      "Még nincs tervem, csak elképzelésem",
      "4-8 millió Ft",
      "Natúr tölgy / furnér",
    ]) {
      await answerQuestion(openedEarly.lead.id, answer);
    }
    const earlyReport = await setJourneyPhase(openedEarly.lead.id, 4);
    expect(earlyReport.phase).toBe(4);
    expect(earlyReport.booking).toBeNull();
  });

  it("builds encoded calendar links and a Budapest ICS file", () => {
    const input = {
      name: "Kovács Anna",
      furnitureType: "Konyhabútor",
      location: "Budapest",
      phone: "+36 30 123 4567",
      email: "anna@example.com",
      date: "2026-12-22",
      time: "10:00",
    };
    const google = googleCalendarUrl(input);
    const outlook = outlookCalendarUrl(input);
    expect(google.startsWith("https://calendar.google.com/calendar/render?")).toBe(true);
    expect(google).toContain("ctz=Europe%2FBudapest");
    expect(google).toContain("20261222T100000%2F20261222T103000");
    expect(outlook.startsWith("https://outlook.live.com/calendar/0/deeplink/compose?")).toBe(true);
    expect(outlook).toContain("startdt=2026-12-22T10%3A00%3A00");
    const ics = buildConsultationIcs(input, new Date("2026-12-21T10:00:00Z"));
    expect(ics).toContain("DTSTART;TZID=Europe/Budapest:20261222T100000");
    expect(ics).toContain("DTEND;TZID=Europe/Budapest:20261222T103000");
    expect(ics).toContain("SUMMARY:NUBUT Furniture konzultáció - Vadász Márkó");
    expect(ics).toContain("LOCATION:Online / Telefonos konzultáció (+36 30 695 1205)");
    expect(ics.includes("\u2014")).toBe(false);
  });

  it("builds a downloadable quote PDF with Hungarian diacritics", async () => {
    const started = await startConversation({ source: "test", environment: "local" });
    for (const answer of [
      "Kovács Anna",
      "+36 30 123 4567",
      "anna@example.com",
      "Konyhabútor",
      "Győr",
      "Közepes projekt (konyha vagy több bútor)",
      "3-6 hónapon belül",
      "Még nincs tervem, csak elképzelésem",
      "4-8 millió Ft",
      "Natúr tölgy / furnér",
    ]) {
      await answerQuestion(started.lead.id, answer);
    }
    const lead = await getLead(started.lead.id);
    const flow = await journeyPayload(started.lead.id);
    expect(lead).toBeTruthy();
    expect(flow?.journey.lines.length).toBeGreaterThan(0);
    const sheet = sheetFromLead(lead!, 0);
    const pdf = await buildQuotePdf({
      sheet,
      lines: flow!.journey.lines,
      booking: { date: "2026-12-22", time: "10:00" },
      furnitureType: lead!.furnitureType,
      projectSize: lead!.projectSize,
      frontMaterial: lead!.frontMaterial,
      issuedAt: new Date("2026-12-21T10:00:00Z"),
    });
    expect(pdf.subarray(0, 5).toString()).toBe("%PDF-");
    expect(pdf.byteLength).toBeGreaterThan(2000);
    expect(quotePdfFilename(sheet.name)).toBe("NUBUT-arajanlat-kovacs-anna.pdf");

    const dir = mkdtempSync(path.join(tmpdir(), "nubut-pdf-"));
    const file = path.join(dir, "quote.pdf");
    writeFileSync(file, pdf);
    const text = execFileSync("pdftotext", ["-enc", "UTF-8", file, "-"], { encoding: "utf8" }).replace(/\s+/g, " ");
    for (const needle of [
      "Tájékoztató árajánlat és projektösszefoglaló",
      "Ügyfél- és projektadatok",
      "Kovács Anna",
      "Telefonszám",
      "E-mail cím",
      "Költségkeret",
      "Strukturált kalkuláció",
      "Nettó összesen",
      "ÁFA (27%)",
      "Bruttó összeg",
      "Tájékoztató kalkuláció mintaártábla alapján, végleges ajánlat helyszíni felmérés után készül.",
      "Lefoglalt konzultáció",
      "Vadász Márkó",
      "2094 Nagykovácsi, Greszl Ferenc utca 16/B.",
      "ő",
      "ű",
      "műhely",
      "Győr",
      "Natúr tölgy / furnér",
    ]) {
      expect(text).toContain(needle);
    }
    expect(text.includes("\u2014")).toBe(false);
    const fonts = execFileSync("pdffonts", [file], { encoding: "utf8" });
    expect(fonts).toMatch(/DejaVuSans/);
  });
});

