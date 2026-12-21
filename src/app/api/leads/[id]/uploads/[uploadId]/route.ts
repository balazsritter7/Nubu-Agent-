import { assertLeadAccess } from "@/lib/conversation";
import { bearerToken, error } from "@/lib/http";
import { getUploadContent } from "@/lib/leads";
import { requireOwner } from "@/lib/owner-auth";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string; uploadId: string }> },
) {
  const { id, uploadId } = await context.params;
  const owner = await requireOwner(request);
  const allowed =
    !(owner instanceof Response) || (await assertLeadAccess(id, bearerToken(request)));
  if (!allowed) return error("Nincs jogosultság.", 401);
  const file = await getUploadContent(id, uploadId);
  if (!file) return error("A fájl nem található.", 404);
  const bytes = Buffer.isBuffer(file.content)
    ? new Uint8Array(file.content)
    : new Uint8Array(file.content);
  const download = new URL(request.url).searchParams.get("download") === "1";
  return new Response(bytes, {
    headers: {
      "content-type": file.mime_type,
      "content-disposition": `${download ? "attachment" : "inline"}; filename="${file.original_name.replace(/"/g, "")}"`,
      "cache-control": "private, no-store",
      "x-content-type-options": "nosniff",
    },
  });
}
