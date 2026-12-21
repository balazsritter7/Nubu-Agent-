import nodemailer from "nodemailer";
import { sql } from "./db";
import { newId } from "./ids";
import type { LeadRecord, QualificationSettings } from "./types";
import { sheetFromLead } from "./sheet";

export async function dispatchQualifiedNotification(
  lead: LeadRecord,
  settings: QualificationSettings,
): Promise<void> {
  const sheet = sheetFromLead(lead, 0);
  const subject = `NUBUT: minősített érdeklődő, ${lead.contactName ?? lead.id}`;
  const body = [
    "Új minősített érdeklődő érkezett.",
    "",
    `Név: ${sheet.name}`,
    `Telefonszám: ${sheet.phone}`,
    `E-mail cím: ${sheet.email}`,
    `Bútor típusa: ${sheet.furnitureType}`,
    `Helyszín: ${sheet.location}`,
    `Projekt mérete: ${sheet.projectSize}`,
    `Ütemezés: ${sheet.schedule}`,
    `Tervek: ${sheet.plans}`,
    `Költségkeret: ${sheet.budgetRange}`,
    `Frontanyag: ${sheet.frontMaterial}`,
    "",
    "Vadász Márkó személyesen nézze át a Projekt adatlapot. Ebben a fázisban árajánlat nem készül.",
  ].join("\n");

  await logNotification({
    leadId: lead.id,
    channel: "dashboard",
    target: "Tulajdonosi nézet",
    status: "recorded",
    detail: "A minősített lead megjelent a tulajdonosi nézetben.",
  });

  const webhookUrl =
    settings.notifyWebhookUrl.trim() || process.env.NOTIFY_WEBHOOK_URL?.trim() || "";
  if (webhookUrl) {
    await sendWebhook(lead.id, webhookUrl, { subject, body, leadId: lead.id, sheet });
  } else {
    await logNotification({
      leadId: lead.id,
      channel: "webhook",
      target: "[nincs beállítva]",
      status: "skipped",
      detail: "Nincs értesítési webhook URL. A naplóbejegyzés ettől még elkészült.",
    });
  }

  const smtpHost = process.env.SMTP_HOST?.trim() ?? "";
  const notifyEmail = settings.notifyEmail.trim() || process.env.NOTIFY_EMAIL?.trim() || "";
  if (smtpHost && notifyEmail) {
    await sendEmail(lead.id, notifyEmail, subject, body);
  } else {
    await logNotification({
      leadId: lead.id,
      channel: "email",
      target: notifyEmail || "[nincs beállítva]",
      status: "skipped",
      detail:
        "SMTP nincs konfigurálva, ezért e-mail nem ment ki. A tulajdonosi napló rögzítette az értesítési szándékot.",
    });
  }
}

async function sendWebhook(
  leadId: string,
  webhookUrl: string,
  payload: unknown,
): Promise<void> {
  let parsed: URL;
  try {
    parsed = new URL(webhookUrl);
  } catch {
    await logNotification({
      leadId,
      channel: "webhook",
      target: webhookUrl,
      status: "failed",
      detail: "Az értesítési webhook URL érvénytelen.",
    });
    return;
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    await logNotification({
      leadId,
      channel: "webhook",
      target: webhookUrl,
      status: "failed",
      detail: "Az értesítési webhook csak http vagy https lehet.",
    });
    return;
  }

  try {
    const response = await fetch(parsed, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(payload),
    });
    await logNotification({
      leadId,
      channel: "webhook",
      target: webhookUrl,
      status: response.ok ? "delivered" : "failed",
      detail: `Webhook válasz: HTTP ${response.status}.`,
    });
  } catch (error) {
    await logNotification({
      leadId,
      channel: "webhook",
      target: webhookUrl,
      status: "failed",
      detail: error instanceof Error ? error.message : "A webhook hívás sikertelen.",
    });
  }
}

async function sendEmail(
  leadId: string,
  to: string,
  subject: string,
  body: string,
): Promise<void> {
  try {
    const transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT || "587"),
      secure: process.env.SMTP_SECURE === "true",
      auth:
        process.env.SMTP_USER && process.env.SMTP_PASS
          ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
          : undefined,
    });
    await transporter.sendMail({
      from: process.env.SMTP_FROM || process.env.SMTP_USER || "nubut@localhost",
      to,
      subject,
      text: body,
    });
    await logNotification({
      leadId,
      channel: "email",
      target: to,
      status: "delivered",
      detail: "Az értesítő e-mail kiment.",
    });
  } catch (error) {
    await logNotification({
      leadId,
      channel: "email",
      target: to,
      status: "failed",
      detail: error instanceof Error ? error.message : "Az e-mail küldés sikertelen.",
    });
  }
}

export async function logNotification(input: {
  leadId: string;
  channel: string;
  target: string;
  status: string;
  detail: string;
}): Promise<void> {
  await sql(
    `insert into notification_log (id, lead_id, channel, target, status, detail)
     values ($1, $2, $3, $4, $5, $6)`,
    [newId("ntf"), input.leadId, input.channel, input.target, input.status, input.detail],
  );
}
