import { assertLeadAccess, conversationState } from "@/lib/conversation";
import { bearerToken, error, json } from "@/lib/http";
import { allowRequest, clientKey } from "@/lib/rate-limit";
import { storeLeadUpload } from "@/lib/upload-handler";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  if (!allowRequest(`upload:${clientKey(request)}`, 20)) {
    return error("Túl sok kérés érkezett. Kérem, várjon egy percet.", 429);
  }
  const { id } = await context.params;
  if (!(await assertLeadAccess(id, bearerToken(request)))) {
    return error("Nincs jogosultság ehhez a beszélgetéshez.", 401);
  }
  const form = await request.formData();
  const file = form.get("file");
  if (!(file instanceof File)) return error("Kérem, válasszon fájlt.");
  try {
    await storeLeadUpload(id, file);
  } catch (err) {
    return error(err instanceof Error ? err.message : "A feltöltés sikertelen.");
  }
  return json(await conversationState(id));
}
