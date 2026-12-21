import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import PDFDocument from "pdfkit";
import { formatConsultationLong, OWNER_NAME, OWNER_PHONE } from "./calendar-links";
import { formatHuf, lineOptionsCatalog, quoteTotals, type QuoteLine } from "./pricing";
import type { ProjectSheet } from "./types";

const WALNUT = "#4A2E1B";
const INK = "#1F1D1A";
const MUTED = "#5E574E";
const LINE = "#EAE3DA";
const LINEN = "#F7F3EE";
const PAGE_BOTTOM = 790;

export type QuotePdfInput = {
  sheet: ProjectSheet;
  lines: QuoteLine[];
  booking: { date: string; time: string } | null;
  furnitureType: string | null;
  projectSize: string | null;
  frontMaterial: string | null;
  issuedAt?: Date;
};

export function quotePdfFilename(name: string): string {
  const slug = name
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  return `NUBUT-arajanlat-${slug || "projekt"}.pdf`;
}

function fontFile(name: string): string {
  const candidates = [
    path.join(process.cwd(), "src/fonts", name),
    path.join(process.cwd(), "public/fonts", name),
    path.join("/usr/share/fonts/truetype/dejavu", name),
  ];
  const found = candidates.find((candidate) => existsSync(candidate));
  if (!found) throw new Error("A PDF betűkészlet nem található.");
  return found;
}

function optionLabel(line: QuoteLine, input: QuotePdfInput): string {
  const options = lineOptionsCatalog({
    furnitureType: input.furnitureType,
    projectSize: input.projectSize,
    frontMaterial: input.frontMaterial,
  })[line.id];
  return options?.find((option) => option.id === line.optionId)?.label ?? line.optionId;
}

export async function buildQuotePdf(input: QuotePdfInput): Promise<Buffer> {
  const doc = new PDFDocument({
    size: "A4",
    margin: 48,
    info: {
      Title: "Tájékoztató árajánlat és projektösszefoglaló",
      Author: "NUBUT Furniture",
    },
  });
  doc.registerFont("DejaVu", readFileSync(fontFile("DejaVuSans.ttf")));
  doc.registerFont("DejaVu-Bold", readFileSync(fontFile("DejaVuSans-Bold.ttf")));

  const chunks: Buffer[] = [];
  doc.on("data", (chunk: Buffer) => chunks.push(chunk));
  const done = new Promise<Buffer>((resolve, reject) => {
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);
  });

  const issued = input.issuedAt ?? new Date();
  const dateLabel = new Intl.DateTimeFormat("hu-HU", {
    year: "numeric",
    month: "long",
    day: "numeric",
  }).format(issued);

  doc.rect(0, 0, 595.28, 132).fill(LINEN);
  doc.fillColor(WALNUT).font("DejaVu-Bold").fontSize(22).text("nubut.", 48, 24);
  doc.fillColor(MUTED).font("DejaVu").fontSize(8).text("FURNITURE", 48, 50, { characterSpacing: 1.6 });
  doc.fillColor(MUTED).font("DejaVu").fontSize(9).text(dateLabel, 300, 28, { width: 247, align: "right" });
  doc.fillColor(INK).font("DejaVu").fontSize(8).text("NUBUT Furniture", 300, 44, { width: 247, align: "right" });
  doc.text("2094 Nagykovácsi, Greszl Ferenc utca 16/B.", 300, 56, { width: 247, align: "right" });
  doc.text(`${OWNER_PHONE}  ·  vadaszmarko@nubut.hu`, 300, 68, { width: 247, align: "right" });
  doc.text(OWNER_NAME, 300, 80, { width: 247, align: "right" });
  doc.fillColor(INK).font("DejaVu-Bold").fontSize(14).text("Tájékoztató árajánlat és projektösszefoglaló", 48, 102, {
    width: 499,
  });

  doc.y = 152;
  section(doc, "Ügyfél- és projektadatok");
  const fields: Array<[string, string]> = [
    ["Név", input.sheet.name],
    ["Telefonszám", input.sheet.phone],
    ["E-mail cím", input.sheet.email],
    ["Helyszín", input.sheet.location],
    ["Bútor típusa", input.sheet.furnitureType],
    ["Projekt mérete", input.sheet.projectSize],
    ["Ütemezés", input.sheet.schedule],
    ["Frontanyag", input.sheet.frontMaterial],
    ["Tervek", input.sheet.plans],
    ["Költségkeret", input.sheet.budgetRange],
  ];
  for (let index = 0; index < fields.length; index += 2) {
    ensureSpace(doc, 36);
    const y = doc.y;
    drawField(doc, fields[index][0], fields[index][1], 48, y, 240);
    if (fields[index + 1]) drawField(doc, fields[index + 1][0], fields[index + 1][1], 310, y, 237);
    doc.y = y + 34;
  }

  doc.moveDown(0.3);
  section(doc, "Strukturált kalkuláció");
  const columns = [132, 148, 36, 92, 91];
  drawRow(doc, ["Tétel", "Választék", "Db", "Nettó egységár", "Nettó összesen"], columns, true);
  for (const line of input.lines) {
    drawRow(
      doc,
      [
        line.label,
        optionLabel(line, input),
        String(line.quantity),
        formatHuf(line.unitNetHuf),
        formatHuf(line.quantity * line.unitNetHuf),
      ],
      columns,
      false,
    );
  }

  const totals = quoteTotals(input.lines);
  ensureSpace(doc, 78);
  doc.moveDown(0.4);
  totalLine(doc, "Nettó összesen", formatHuf(totals.netHuf), false);
  totalLine(doc, "ÁFA (27%)", formatHuf(totals.vatHuf), false);
  totalLine(doc, "Bruttó összeg", formatHuf(totals.grossHuf), true);
  doc.moveDown(0.35);
  doc.font("DejaVu").fontSize(9).fillColor(MUTED).text(
    "Tájékoztató kalkuláció mintaártábla alapján, végleges ajánlat helyszíni felmérés után készül.",
    48,
    doc.y,
    { width: 499 },
  );

  doc.moveDown(0.8);
  section(doc, "Lefoglalt konzultáció");
  if (input.booking) {
    doc.font("DejaVu-Bold").fontSize(11).fillColor(INK).text(
      formatConsultationLong(input.booking.date, input.booking.time),
      48,
      doc.y,
      { width: 499 },
    );
    doc.font("DejaVu").fontSize(11).text(`30 perces konzultáció, ${OWNER_NAME}`, 48, doc.y, { width: 499 });
    doc.text(`${input.sheet.name}, ${input.sheet.phone}, ${input.sheet.email}`, 48, doc.y, { width: 499 });
  } else {
    doc.font("DejaVu").fontSize(11).fillColor(INK).text("Még nincs lefoglalva.", 48, doc.y, { width: 499 });
  }

  doc.moveDown(1.2);
  doc.font("DejaVu").fontSize(8).fillColor(MUTED).text(
    "NUBUT Furniture műhely, 2094 Nagykovácsi. A dokumentum tájékoztató jellegű.",
    48,
    doc.y,
    { width: 499 },
  );

  doc.end();
  return done;
}

function section(doc: PDFKit.PDFDocument, title: string) {
  ensureSpace(doc, 28);
  doc.font("DejaVu-Bold").fontSize(13).fillColor(WALNUT).text(title, 48, doc.y, { width: 499 });
  doc.moveDown(0.35);
}

function drawField(doc: PDFKit.PDFDocument, label: string, value: string, x: number, y: number, width: number) {
  doc.font("DejaVu").fontSize(8).fillColor(MUTED).text(label, x, y, { width });
  doc.font("DejaVu-Bold").fontSize(10).fillColor(INK).text(value, x, y + 12, { width });
}

function drawRow(doc: PDFKit.PDFDocument, values: string[], columns: number[], header: boolean) {
  doc.font(header ? "DejaVu-Bold" : "DejaVu").fontSize(8);
  const heights = values.map((value, index) => doc.heightOfString(value, { width: columns[index] - 8 }));
  const rowHeight = Math.max(16, ...heights) + 8;
  ensureSpace(doc, rowHeight + 4);
  const y = doc.y;
  let x = 48;
  doc.fillColor(header ? MUTED : INK);
  values.forEach((value, index) => {
    doc.text(value, x, y, { width: columns[index] - 8 });
    x += columns[index];
  });
  doc.y = y + rowHeight;
  doc.moveTo(48, doc.y - 4).lineTo(547, doc.y - 4).strokeColor(LINE).stroke();
}

function totalLine(doc: PDFKit.PDFDocument, label: string, value: string, strong: boolean) {
  const y = doc.y;
  doc.font(strong ? "DejaVu-Bold" : "DejaVu").fontSize(strong ? 12 : 10).fillColor(INK).text(label, 48, y, {
    width: 260,
  });
  doc.fillColor(strong ? WALNUT : INK).text(value, 320, y, { width: 227, align: "right" });
  doc.y = y + (strong ? 20 : 16);
}

function ensureSpace(doc: PDFKit.PDFDocument, height: number) {
  if (doc.y + height > PAGE_BOTTOM) doc.addPage();
}
