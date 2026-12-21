import { requireOwner } from "@/lib/owner-auth";
import { json } from "@/lib/http";
import { listActivity, listNotifications } from "@/lib/leads";

export async function GET(request: Request) {
  const identity = await requireOwner(request);
  if (identity instanceof Response) return identity;
  const [activity, notifications] = await Promise.all([listActivity(), listNotifications()]);
  return json({ activity, notifications });
}
