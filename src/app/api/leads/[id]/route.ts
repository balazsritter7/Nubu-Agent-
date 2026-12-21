import { requireOwner } from "@/lib/owner-auth";
import { error, json } from "@/lib/http";
import { leadDetail } from "@/lib/leads";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const identity = await requireOwner(request);
  if (identity instanceof Response) return identity;
  const { id } = await context.params;
  const detail = await leadDetail(id);
  if (!detail) return error("A lead nem található.", 404);
  return json(detail);
}
