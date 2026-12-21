import { requireOwner } from "@/lib/owner-auth";
import { listLeads, listUploads } from "@/lib/leads";
import { sheetFromLead } from "@/lib/sheet";
import { STATUS_LABEL } from "@/lib/types";

export async function GET(request: Request) {
  const identity = await requireOwner(request);
  if (identity instanceof Response) return identity;
  const leads = await listLeads({});
  const format = new URL(request.url).searchParams.get("format") === "csv" ? "csv" : "json";
  const rows = [];
  for (const lead of leads) {
    const uploads = await listUploads(lead.id);
    rows.push({
      lead,
      sheet: sheetFromLead(lead, uploads.length, uploads),
    });
  }
  if (format === "json") {
    return new Response(JSON.stringify({ leads: rows }, null, 2), {
      headers: {
        "content-type": "application/json; charset=utf-8",
        "content-disposition": 'attachment; filename="nubut-leads.json"',
        "cache-control": "private, no-store",
      },
    });
  }
  const header = [
    "Azonosító",
    "Státusz",
    "Név",
    "Telefonszám",
    "E-mail cím",
    "Bútor típusa",
    "Helyszín",
    "Projekt mérete",
    "Ütemezés",
    "Tervek",
    "Költségkeret",
    "Frontanyag",
    "Mintaadat",
  ];
  const lines = [
    header.map(csvCell).join(","),
    ...rows.map(({ lead, sheet }) =>
      [
        lead.id,
        STATUS_LABEL[lead.status],
        sheet.name,
        sheet.phone,
        sheet.email,
        sheet.furnitureType,
        sheet.location,
        sheet.projectSize,
        sheet.schedule,
        sheet.plans,
        sheet.budgetRange,
        sheet.frontMaterial,
        lead.isSample ? "Mintaadat" : "",
      ]
        .map(csvCell)
        .join(","),
    ),
  ];
  return new Response(`\uFEFF${lines.join("\n")}`, {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": 'attachment; filename="nubut-leads.csv"',
      "cache-control": "private, no-store",
    },
  });
}

function csvCell(value: string): string {
  return `"${value.replace(/"/g, '""')}"`;
}
