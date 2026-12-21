import { answerQuestion, assertLeadAccess, conversationState } from "@/lib/conversation";
import { bearerToken, error, json } from "@/lib/http";
import { allowRequest, clientKey } from "@/lib/rate-limit";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  if (!allowRequest(`message:${clientKey(request)}`, 60)) {
    return error("Túl sok kérés érkezett. Kérem, várjon egy percet.", 429);
  }
  const { id } = await context.params;
  if (!(await assertLeadAccess(id, bearerToken(request)))) {
    return error("Nincs jogosultság ehhez a beszélgetéshez.", 401);
  }
  const body = (await request.json().catch(() => ({}))) as { message?: string };
  try {
    await answerQuestion(id, body.message ?? "");
  } catch (err) {
    return error(err instanceof Error ? err.message : "A válasz mentése sikertelen.");
  }
  const state = await conversationState(id);
  return json(state);
}
