import { ready } from "@/lib/db";
import { json } from "@/lib/http";
import { llmConfigured } from "@/lib/llm";

export async function GET() {
  await ready();
  return json({
    ok: true,
    phase: 1,
    llm: llmConfigured() ? "configured" : "deterministic",
  });
}
