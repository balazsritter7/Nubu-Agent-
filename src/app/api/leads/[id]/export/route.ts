import { requireOwner } from "@/lib/owner-auth";
import { error } from "@/lib/http";
import { leadDetail } from "@/lib/leads";
import { STATUS_LABEL } from "@/lib/types";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const identity = await requireOwner(request);
  if (identity instanceof Response) return identity;
  const { id } = await context.params;
  const detail = await leadDetail(id);
  if (!detail) return error("A lead nem található.", 404);
  const format = new URL(request.url).searchParams.get("format") === "csv" ? "csv" : "json";
  if (format === "json") {
    return new Response(JSON.stringify(detail, null, 2), {
      headers: {
        "content-type": "application/json; charset=utf-8",
        "content-disposition": `attachment; filename="${id}.json"`,
        "cache-control": "private, no-store",
      },
    });
  }
  const sheet = detail.sheet;
  const rows = [
    ["Mező", "Érték"],
    ["Azonosító", detail.lead.id],
    ["Státusz", STATUS_LABEL[detail.lead.status]],
    ["Név", sheet.name],
    ["Telefonszám", sheet.phone],
    ["E-mail cím", sheet.email],
    ["Bútor típusa", sheet.furnitureType],
    ["Helyszín", sheet.location],
    ["Projekt mérete", sheet.projectSize],
    ["Ütemezés", sheet.schedule],
    ["Tervek", sheet.plans],
    ["Költségkeret", sheet.budgetRange],
    ["Frontanyag", sheet.frontMaterial],
    ["Mintaadat", detail.lead.isSample ? "igen" : "nem"],
  ];
  const csv = `\uFEFF${rows.map((row) => row.map(csvCell).join(",")).join("\n")}`;
  return new Response(csv, {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="${id}.csv"`,
      "cache-control": "private, no-store",
    },
  });
}

function csvCell(value: string): string {
  return `"${value.replace(/"/g, '""')}"`;
}
