import type { DescriptionAnalysisOutput, ItemCategory } from "@/types";
import { callGeminiJson, isGeminiAvailable } from "./gemini-client";

const STOPWORDS = new Set([
  "the", "a", "an", "and", "or", "in", "on", "at", "to", "for", "of", "with", "near",
  "by", "is", "was", "it", "my", "i", "lost", "found", "item", "around", "about", "this",
  "that", "has", "have", "had", "very", "some", "from",
]);

const SYNONYM_MAP: Record<string, string> = {
  airpods: "earbuds",
  earphones: "earbuds",
  headset: "headphones",
  macbook: "laptop",
  notebook: "laptop",
  thinkpad: "laptop",
  cellphone: "smartphone",
  mobile: "smartphone",
  iphone: "smartphone",
  android: "smartphone",
  rucksack: "backpack",
  bagpack: "backpack",
  purse: "wallet",
  billfold: "wallet",
  flask: "bottle",
  thermos: "bottle",
  hydroflask: "bottle",
  grey: "gray",
  specs: "glasses",
  eyeglasses: "glasses",
  idcard: "college_id",
};

export interface DescriptionAgentInput {
  itemName: string;
  category: ItemCategory;
  description: string;
  features: string[];
}

export function normalizeTokens(text: string): string[] {
  const rawTokens = text
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, " ")
    .split(/\s+/)
    .filter((t) => t.length > 1 && !STOPWORDS.has(t));

  const mapped = rawTokens.map((token) => SYNONYM_MAP[token] ?? token);
  return Array.from(new Set(mapped));
}

export async function runDescriptionAnalysisAgent(
  input: DescriptionAgentInput
): Promise<DescriptionAnalysisOutput> {
  const combined = `${input.itemName} ${input.description} ${input.features.join(" ")}`;
  const normalizedTokens = normalizeTokens(combined);

  let geminiRetries: number | undefined;
  let geminiError: string | undefined;

  if (isGeminiAvailable()) {
    const prompt = `You are the Description Analysis Agent for a campus Lost & Found AI platform.
Analyze this item report:
Title: "${input.itemName}"
Category: "${input.category}"
Description: "${input.description}"
Features: ${JSON.stringify(input.features)}

Return strict JSON:
{
  "keywords": string[],
  "attributes": {
    "brand": string | null,
    "color": string | null,
    "model": string | null,
    "condition": string | null,
    "identifiers": string[]
  },
  "conflicts": string[],
  "semanticSummary": string
}`;

    const geminiRes = await callGeminiJson<{
      keywords: string[];
      attributes: {
        brand?: string | null;
        color?: string | null;
        model?: string | null;
        condition?: string | null;
        identifiers: string[];
      };
      conflicts: string[];
      semanticSummary: string;
    }>(prompt);
    geminiRetries = geminiRes.retries;
    geminiError = geminiRes.error;

    if (geminiRes.usedGemini && geminiRes.data) {
      return {
        mode: "gemini",
        keywords: geminiRes.data.keywords ?? normalizedTokens.slice(0, 10),
        attributes: {
          brand: geminiRes.data.attributes?.brand ?? undefined,
          color: geminiRes.data.attributes?.color ?? undefined,
          model: geminiRes.data.attributes?.model ?? undefined,
          condition: geminiRes.data.attributes?.condition ?? undefined,
          identifiers: geminiRes.data.attributes?.identifiers ?? [],
        },
        normalizedTokens,
        conflicts: geminiRes.data.conflicts ?? [],
        semanticSummary: geminiRes.data.semanticSummary ?? input.description.slice(0, 160),
        retries: geminiRetries,
      };
    }
  }

  // Deterministic semantic extraction
  const lower = combined.toLowerCase();
  const colors = ["black", "white", "silver", "gray", "blue", "red", "green", "brown", "tan", "gold", "purple"];
  const brands = ["apple", "samsung", "sony", "bose", "dell", "hp", "lenovo", "hydroflask", "casio", "fossil", "jbl"];
  const conditions = ["scratched", "new", "worn", "cracked", "dented", "mint"];

  const detectedColor = colors.find((c) => lower.includes(c));
  const detectedBrand = brands.find((b) => lower.includes(b));
  const detectedCondition = conditions.find((c) => lower.includes(c));

  const identifierMatches = combined.match(/\b[A-Z0-9]{4,12}\b/g) ?? [];
  const conflicts: string[] = [];
  if (colors.filter((c) => lower.includes(c)).length > 2) {
    conflicts.push("Multiple primary colors mentioned; verify main body vs accent color.");
  }

  return {
    mode: "deterministic_fallback",
    keywords: normalizedTokens.slice(0, 12),
    attributes: {
      brand: detectedBrand,
      color: detectedColor,
      condition: detectedCondition,
      identifiers: Array.from(new Set(identifierMatches)).slice(0, 5),
    },
    normalizedTokens,
    conflicts,
    semanticSummary: `Extracted ${normalizedTokens.length} semantic tokens${detectedBrand ? `, brand "${detectedBrand}"` : ""}${detectedColor ? `, color "${detectedColor}"` : ""}.`,
    retries: geminiRetries,
    error: geminiError,
  };
}
