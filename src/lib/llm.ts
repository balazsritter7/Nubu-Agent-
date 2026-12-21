import { containsForbiddenDash } from "./copy";

export function llmConfigured(): boolean {
  return Boolean(process.env.OPENAI_API_KEY?.trim());
}

export async function phraseAssistantMessage(input: {
  fallback: string;
  sheetSummary: string;
  userMessage?: string;
}): Promise<string> {
  const apiKey = process.env.OPENAI_API_KEY?.trim();
  if (!apiKey) return input.fallback;

  const baseUrl = (process.env.OPENAI_BASE_URL?.trim() || "https://api.openai.com/v1").replace(
    /\/$/,
    "",
  );
  const model = process.env.OPENAI_MODEL?.trim() || "gpt-4o-mini";

  try {
    const response = await fetch(`${baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        authorization: `Bearer ${apiKey}`,
        "content-type": "application/json",
      },
      body: JSON.stringify({
        model,
        temperature: 0.3,
        messages: [
          {
            role: "system",
            content:
              "Ön a NUBUT Furniture előminősítő asszisztense. Magyarul, magázódva, röviden és konkrétan válaszol. Soha ne közöljön árat, ne becsüljön költséget, és ne készítsen ajánlatot. Ne használjon gondolatjelet. Ne találjon ki hiányzó adatot. A megadott tartalék szöveget fogalmazza természetesebbre, de a kérdés vagy a záró üzenet értelme maradjon ugyanaz.",
          },
          {
            role: "user",
            content: [
              `Projekt adatlap jelenlegi állapota: ${input.sheetSummary}`,
              input.userMessage ? `Érdeklődő utolsó válasza: ${input.userMessage}` : "",
              `Kötelező tartalék szöveg: ${input.fallback}`,
            ]
              .filter(Boolean)
              .join("\n"),
          },
        ],
      }),
    });
    if (!response.ok) return input.fallback;
    const data = (await response.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const text = data.choices?.[0]?.message?.content?.trim() ?? "";
    if (!text || containsForbiddenDash(text) || mentionsPrice(text)) return input.fallback;
    return text;
  } catch {
    return input.fallback;
  }
}

function mentionsPrice(text: string): boolean {
  const value = text.toLowerCase();
  return (
    /\d[\d\s.]*\s*(ft|huf|forint)/.test(value) ||
    value.includes("árajánlatot készít") ||
    value.includes("az ár ") ||
    value.includes("becsült ár")
  );
}
