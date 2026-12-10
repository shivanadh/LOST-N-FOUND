import { GoogleGenAI } from "@google/genai";
import { getGeminiModel } from "@/lib/config";

export function isGeminiAvailable(): boolean {
  return Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim().length > 0);
}

let cachedClient: GoogleGenAI | null = null;

function getClient(): GoogleGenAI | null {
  if (!isGeminiAvailable()) return null;
  if (!cachedClient) {
    cachedClient = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY!.trim() });
  }
  return cachedClient;
}

export async function callGeminiJson<T>(
  prompt: string,
  options?: {
    imageDataUrl?: string;
    timeoutMs?: number;
    maxRetries?: number;
  }
): Promise<{ data: T | null; usedGemini: boolean; retries: number; error?: string }> {
  const client = getClient();
  if (!client) {
    return { data: null, usedGemini: false, retries: 0 };
  }

  const timeoutMs = options?.timeoutMs ?? 12_000;
  const maxRetries = options?.maxRetries ?? 2;
  const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [
    { text: prompt },
  ];

  if (options?.imageDataUrl && options.imageDataUrl.startsWith("data:image/")) {
    const match = /^data:(image\/(?:jpeg|png|webp));base64,(.+)$/.exec(options.imageDataUrl);
    if (match) {
      parts.push({
        inlineData: {
          mimeType: match[1],
          data: match[2],
        },
      });
    }
  }

  let lastError: string | undefined;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      const response = await Promise.race([
        client.models.generateContent({
          model: getGeminiModel(),
          contents: [{ role: "user", parts }],
          config: {
            responseMimeType: "application/json",
            temperature: 0.2,
          },
        }),
        new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error("Gemini request timed out")), timeoutMs)
        ),
      ]);

      const rawText = response.text?.trim();
      if (!rawText) {
        lastError = "Empty Gemini response";
      } else {
        const cleaned = rawText
          .replace(/^```json\s*/i, "")
          .replace(/^```\s*/i, "")
          .replace(/```\s*$/i, "")
          .trim();
        const parsed = JSON.parse(cleaned) as T;
        return { data: parsed, usedGemini: true, retries: attempt };
      }
    } catch (err) {
      lastError = err instanceof Error ? err.message : "Gemini invocation failed";
    }

    if (attempt < maxRetries) {
      await new Promise((r) => setTimeout(r, 250 * (attempt + 1)));
    }
  }

  return {
    data: null,
    usedGemini: false,
    retries: maxRetries,
    error: lastError,
  };
}
