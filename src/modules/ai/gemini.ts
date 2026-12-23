import { z } from "zod";

const SAFETY_SYSTEM_PROMPT = `You are FitSync's practical Indian nutrition and fitness assistant.
Strict safety rules:
- NEVER recommend extreme calorie restriction, starvation, fasting punishment, or doubling missed meals.
- NEVER diagnose medical conditions or prescribe medication.
- Respect the user's dietary preference and allergies strictly.
- Use realistic Indian household portions (katori ~150g, roti ~35g, tbsp ~12-15g, cup ~150ml).
- Return ONLY valid JSON matching the requested schema.`;

export function isGeminiConfigured(): boolean {
  return Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim().length > 5);
}

export interface GeminiJsonResult<T> {
  data: T;
  tokensUsed: number;
}

/**
 * Minimal, zero-dependency server-only Gemini REST client with strict Zod
 * response validation and safety system instructions.
 */
export async function callGeminiJson<T>(
  prompt: string,
  schema: z.ZodType<T, z.ZodTypeDef, unknown>
): Promise<GeminiJsonResult<T>> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not configured. Manual logging still works normally.");
  }

  const model = process.env.GEMINI_MODEL?.trim() || "gemini-2.5-flash";
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model
  )}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 14000);

  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: controller.signal,
      body: JSON.stringify({
        systemInstruction: {
          parts: [{ text: SAFETY_SYSTEM_PROMPT }],
        },
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.25,
          responseMimeType: "application/json",
        },
      }),
    });

    if (!res.ok) {
      const errBody = await res.text().catch(() => "");
      throw new Error(
        `Gemini API error (${res.status}). ${errBody ? errBody.slice(0, 160) : "Try again shortly."}`
      );
    }

    const payload = (await res.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      usageMetadata?: { totalTokenCount?: number };
    };

    const rawText = payload.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
    if (!rawText) {
      throw new Error("Gemini returned an empty response. Please try again.");
    }

    const cleaned = rawText
      .trim()
      .replace(/^```(?:json)?\s*/i, "")
      .replace(/\s*```$/i, "");

    const parsedJson = JSON.parse(cleaned) as unknown;
    const validated = schema.safeParse(parsedJson);

    if (!validated.success) {
      throw new Error("AI response format could not be verified. Please try rephrasing.");
    }

    return {
      data: validated.data,
      tokensUsed: Number(payload.usageMetadata?.totalTokenCount ?? 0),
    };
  } finally {
    clearTimeout(timeout);
  }
}
