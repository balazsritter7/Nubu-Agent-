import { assertLeadAccess, conversationState } from "@/lib/conversation";
import { bearerToken, error, json } from "@/lib/http";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  if (!(await assertLeadAccess(id, bearerToken(request)))) {
    return error("Nincs jogosultság ehhez a beszélgetéshez.", 401);
  }
  const state = await conversationState(id);
  if (!state) return error("A lead nem található.", 404);
  return json(state);
}
