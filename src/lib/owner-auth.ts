import { requireIdentity } from "../../cursor/identity";

export async function requireOwner(request: Request) {
  const identity = await requireIdentity(request);
  if (identity instanceof Response) return identity;
  return identity;
}

export function environmentFromIdentity(stage?: string): string {
  if (!process.env.CURSOR_APP_ID) return "local";
  return stage === "preview" ? "preview" : "production";
}
