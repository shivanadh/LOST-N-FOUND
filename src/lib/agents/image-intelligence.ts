import type { ImageIntelligenceOutput, ItemCategory } from "@/types";
import { callGeminiJson, isGeminiAvailable } from "./gemini-client";

const KNOWN_COLORS = [
  "black",
  "matte black",
  "white",
  "silver",
  "space gray",
  "grey",
  "gray",
  "blue",
  "cobalt blue",
  "navy",
  "red",
  "green",
  "brown",
  "tan",
  "gold",
  "rose gold",
  "purple",
  "violet",
  "orange",
  "yellow",
];

const KNOWN_BRANDS = [
  "apple",
  "airpods",
  "iphone",
  "macbook",
  "samsung",
  "sony",
  "bose",
  "dell",
  "hp",
  "lenovo",
  "hydroflask",
  "yeti",
  "casio",
  "fossil",
  "nike",
  "herschel",
  "jbl",
  "anker",
  "garmin",
  "bellroy",
];

const MATERIALS = ["leather", "metal", "aluminum", "plastic", "silicone", "fabric", "canvas", "stainless steel", "glass"];

export interface ImageAgentInput {
  itemName: string;
  category: ItemCategory;
  description: string;
  imageUrls: string[];
  hints: string[];
}

async function resolveImageDataUrlForGemini(imageUrl: string | undefined): Promise<string | undefined> {
  if (!imageUrl) return undefined;
  if (imageUrl.startsWith("data:image/")) return imageUrl;

  // Only allow fetching from Firebase Storage / Google Cloud Storage to prevent SSRF
  if (
    imageUrl.startsWith("https://firebasestorage.googleapis.com/") ||
    imageUrl.startsWith("https://storage.googleapis.com/")
  ) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 5000);
      const res = await fetch(imageUrl, { signal: controller.signal });
      clearTimeout(timer);
      if (!res.ok) return undefined;
      const contentType = res.headers.get("content-type") || "image/jpeg";
      if (!/^image\/(jpeg|png|webp)/.test(contentType)) return undefined;
      const buf = Buffer.from(await res.arrayBuffer());
      return `data:${contentType.split(";")[0]};base64,${buf.toString("base64")}`;
    } catch {
      return undefined;
    }
  }
  return undefined;
}

export async function runImageIntelligenceAgent(input: ImageAgentInput): Promise<ImageIntelligenceOutput> {
  const firstImage = input.imageUrls[0];
  const resolvedDataUrl = isGeminiAvailable() ? await resolveImageDataUrlForGemini(firstImage) : undefined;

  let geminiRetries: number | undefined;
  let geminiError: string | undefined;

  if (isGeminiAvailable() && resolvedDataUrl) {
    const prompt = `You are the Image Intelligence Agent in a campus Lost & Found AI investigation platform.
Analyze the attached photograph alongside the item title "${input.itemName}" and category "${input.category}".
Return strict JSON with keys:
{
  "probableCategory": one of ["college_id","smartphone","laptop","wallet","earbuds_headphones","watch","books_notebooks","bag","keys","accessories","other"],
  "colors": string[],
  "brands": string[],
  "shape": string,
  "material": string,
  "patterns": string[],
  "distinctiveFeatures": string[],
  "qualityIssues": string[],
  "summary": string,
  "confidence": number (0 to 100)
}`;

    const geminiRes = await callGeminiJson<Omit<ImageIntelligenceOutput, "mode">>(prompt, {
      imageDataUrl: resolvedDataUrl,
    });
    geminiRetries = geminiRes.retries;
    geminiError = geminiRes.error;

    if (geminiRes.usedGemini && geminiRes.data) {
      return {
        ...geminiRes.data,
        mode: "gemini",
        retries: geminiRetries,
      };
    }
  }

  // Deterministic visual metadata extraction fallback
  const corpus = `${input.itemName} ${input.description} ${input.hints.join(" ")} ${input.imageUrls.join(" ")}`.toLowerCase();

  const colors = KNOWN_COLORS.filter((c) => corpus.includes(c));
  const brands = KNOWN_BRANDS.filter((b) => corpus.includes(b));
  const foundMaterial = MATERIALS.find((m) => corpus.includes(m)) ?? inferDefaultMaterial(input.category);
  const shape = inferDefaultShape(input.category);

  const qualityIssues: string[] = [];
  if (input.imageUrls.length === 0) {
    qualityIssues.push("No photograph uploaded; visual profile inferred from textual attributes only.");
  }

  const distinctiveFeatures = [...input.hints];
  if (corpus.includes("scratch")) distinctiveFeatures.push("visible surface scratch");
  if (corpus.includes("sticker")) distinctiveFeatures.push("decorative sticker");
  if (corpus.includes("engraving") || corpus.includes("engraved")) distinctiveFeatures.push("custom engraving");
  if (corpus.includes("brass")) distinctiveFeatures.push("brass accent");
  if (corpus.includes("case")) distinctiveFeatures.push("protective outer case");

  const uniqueFeatures = Array.from(new Set(distinctiveFeatures)).slice(0, 8);
  const uniqueColors = colors.length > 0 ? Array.from(new Set(colors)) : ["unspecified"];

  return {
    mode: "deterministic_fallback",
    probableCategory: input.category,
    colors: uniqueColors,
    brands: Array.from(new Set(brands)),
    shape,
    material: foundMaterial,
    patterns: corpus.includes("striped") ? ["striped"] : corpus.includes("textured") ? ["textured"] : ["solid"],
    distinctiveFeatures: uniqueFeatures,
    qualityIssues,
    summary: `Visual profile (${input.imageUrls.length > 0 ? `${input.imageUrls.length} image(s) indexed` : "text-assisted"}): ${uniqueColors.join(", ")} ${foundMaterial} ${shape}${brands.length ? ` (${brands.join(", ")})` : ""}.`,
    confidence: input.imageUrls.length > 0 ? 84 : 58,
    retries: geminiRetries,
    error: geminiError,
  };
}

function inferDefaultMaterial(category: ItemCategory): string {
  switch (category) {
    case "wallet":
      return "leather";
    case "laptop":
    case "watch":
    case "keys":
      return "metal";
    case "college_id":
      return "pvc card";
    case "books_notebooks":
      return "paper/cardboard";
    case "bag":
      return "fabric/nylon";
    default:
      return "composite/plastic";
  }
}

function inferDefaultShape(category: ItemCategory): string {
  switch (category) {
    case "earbuds_headphones":
      return "compact rounded case";
    case "wallet":
      return "rectangular bi-fold";
    case "smartphone":
    case "college_id":
      return "slim rectangular";
    case "laptop":
      return "clamshell rectangular";
    case "watch":
      return "circular dial with strap";
    default:
      return "standard portable form";
  }
}
