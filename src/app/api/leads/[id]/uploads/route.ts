import { assertLeadAccess } from "@/lib/conversation";
import { bearerToken, error, json } from "@/lib/http";
import { getLead, listUploads } from "@/lib/leads";
import { requireOwner } from "@/lib/owner-auth";
import { storeLeadUpload } from "@/lib/upload-handler";

async function canAccess(request: Request, id: string): Promise<boolean> {
  const owner = await requireOwner(request);
  if (!(owner instanceof Response)) return true;
  return assertLeadAccess(id, bearerToken(request));
}

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  if (!(await canAccess(request, id))) return error("Nincs jogosultság.", 401);
  if (!(await getLead(id))) return error("A lead nem található.", 404);
  return json({ uploads: await listUploads(id) });
}

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  if (!(await canAccess(request, id))) return error("Nincs jogosultság.", 401);
  if (!(await getLead(id))) return error("A lead nem található.", 404);
  const form = await request.formData();
  const file = form.get("file");
  if (!(file instanceof File)) return error("Kérem, válasszon fájlt.");
  try {
    const stored = await storeLeadUpload(id, file);
    return json({ upload: stored, uploads: await listUploads(id) }, 201);
  } catch (err) {
    return error(err instanceof Error ? err.message : "A feltöltés sikertelen.");
  }
}
