import { conversationState, startConversation } from "@/lib/conversation";
import { error, json } from "@/lib/http";
import { allowRequest, clientKey } from "@/lib/rate-limit";

export async function POST(request: Request) {
  if (!allowRequest(`intake:${clientKey(request)}`)) {
    return error("Túl sok kérés érkezett. Kérem, várjon egy percet.", 429);
  }
  const body = (await request.json().catch(() => ({}))) as {
    source?: string;
    inboundNote?: string;
    name?: string;
    email?: string;
    phone?: string;
    message?: string;
  };
  const started = await startConversation({
    source: body.source?.trim() || "web_chat",
    environment: process.env.CURSOR_APP_ID ? "hosted" : "local",
    inboundNote: body.inboundNote,
    prefill: {
      name: body.name,
      email: body.email,
      phone: body.phone,
      message: body.message,
    },
  });
  const state = await conversationState(started.lead.id);
  return json({ ...state, accessToken: started.accessToken }, 201);
}
