import { describe, expect, it } from "vitest";
import { COMPLETION_QUALIFIED, GREETING_AFTER_FORM, QUESTIONS, SUGGESTED_OPTIONS, containsForbiddenDash } from "../src/lib/copy";
import { answerQuestion, startConversation } from "../src/lib/conversation";
import { parseBudgetHuf, qualifyLead, DEFAULT_SETTINGS } from "../src/lib/qualification";
import { validateUpload } from "../src/lib/uploads";
import { ingestWebhookLead, normalizeInbound } from "../src/lib/webhook";
import { listNotifications, getLead } from "../src/lib/leads";
import { readFileSync } from "node:fs";

describe("Phase 1 copy and qualification", () => {
  it("keeps the nine formal questions and never uses an em dash", () => {
    expect(QUESTIONS).toHaveLength(9);
    for (const question of QUESTIONS) {
      expect(SUGGESTED_OPTIONS[question.step]?.length ?? 0).toBeGreaterThan(1);
      for (const option of SUGGESTED_OPTIONS[question.step]) {
        expect(containsForbiddenDash(option.label)).toBe(false);
      }
    }
    for (const question of QUESTIONS) {
      expect(containsForbiddenDash(question.prompt)).toBe(false);
      expect(question.prompt.includes("Ön") || question.prompt.includes("Kérem") || question.prompt.includes("írja") || question.prompt.includes("adja") || question.prompt.includes("Tud") || question.prompt.includes("Milyen") || question.prompt.includes("Hol") || question.prompt.includes("Mekkora") || question.prompt.includes("Mikorra") || question.prompt.includes("Hogyan")).toBe(true);
    }
    expect(containsForbiddenDash(COMPLETION_QUALIFIED)).toBe(false);
    expect(COMPLETION_QUALIFIED).toContain("Vadász Márkó személyesen átnézi");
    expect(COMPLETION_QUALIFIED.toLowerCase()).not.toContain("ft");
    expect(containsForbiddenDash(GREETING_AFTER_FORM)).toBe(false);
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
  it("completes the nine-question flow, stores the sheet, and logs a notification", async () => {
    const started = await startConversation({ source: "test", environment: "local" });
    const answers = [
      "Kovács Anna",
      "anna@example.com, +36 30 123 4567",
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
    expect(stored?.status).toBe("notified");
    const notifications = await listNotifications(started.lead.id);
    expect(notifications.length).toBeGreaterThan(0);
    expect(lead.currentStep).toBe(10);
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
    expect(stored?.currentStep).toBe(3);

    const optionAnswers = [
      SUGGESTED_OPTIONS[3][0].value,
      SUGGESTED_OPTIONS[4][0].value,
      SUGGESTED_OPTIONS[5][0].value,
      SUGGESTED_OPTIONS[6][0].value,
      SUGGESTED_OPTIONS[7][1].value,
      SUGGESTED_OPTIONS[8][1].value,
      SUGGESTED_OPTIONS[9][0].value,
    ];
    let lead = started.lead;
    for (const answer of optionAnswers) {
      lead = await answerQuestion(started.lead.id, answer);
    }
    const finished = await getLead(started.lead.id);
    expect(finished?.furnitureType).toBe("Konyhabútor");
    expect(finished?.location).toBe("Budapest");
    expect(finished?.projectSize).toBe("Egy helyiség, kisebb bútor");
    expect(finished?.schedule).toBe("3 hónapon belül");
    expect(finished?.plansNote).toBe("Még nincs tervem");
    expect(finished?.budgetRange).toBe("2-4 millió Ft");
    expect(finished?.frontMaterial).toBe("Natúr tölgy / furnér");
    expect(lead.currentStep).toBe(10);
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

  it("ships an importable n8n workflow without quote generation", () => {
    const workflow = JSON.parse(
      readFileSync("n8n/nubut-phase1-lead-intake.json", "utf8"),
    ) as { nodes: Array<{ name: string }>; connections: Record<string, unknown> };
    expect(workflow.nodes.length).toBeGreaterThan(8);
    expect(JSON.stringify(workflow).toLowerCase()).not.toContain("árajánlat készítés");
    expect(workflow.connections).toBeTruthy();
  });
});
