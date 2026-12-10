import { DEFAULT_MATCHING_WEIGHTS } from "@/lib/constants";
import type {
  CandidateBand,
  DescriptionAnalysisOutput,
  FoundReport,
  ImageIntelligenceOutput,
  LostReport,
  MatchingWeights,
  MatchScoreBreakdown,
} from "@/types";
import { normalizeTokens } from "./description-analysis";
import { runLocationTimeAgent } from "./location-time";

export interface CandidateEvaluation {
  foundReportId: string;
  lostReportId: string;
  breakdown: MatchScoreBreakdown;
  explanation: string;
  matchingAttributes: string[];
  compatible: boolean;
}

function jaccardSimilarity(a: string[], b: string[]): number {
  if (a.length === 0 || b.length === 0) return 0;
  const setA = new Set(a.map((s) => s.toLowerCase()));
  const setB = new Set(b.map((s) => s.toLowerCase()));
  let intersection = 0;
  for (const item of setA) {
    if (setB.has(item)) intersection++;
  }
  const union = new Set([...setA, ...setB]).size;
  return union === 0 ? 0 : (intersection / union) * 100;
}

export function computeVisualSimilarity(
  lostImg?: ImageIntelligenceOutput,
  foundImg?: ImageIntelligenceOutput
): { score: number; sharedVisualAttributes: string[] } {
  if (!lostImg || !foundImg) {
    return { score: 45, sharedVisualAttributes: [] };
  }

  const sharedVisualAttributes: string[] = [];

  const lostColors = lostImg.colors.filter((c) => c !== "unspecified");
  const foundColors = foundImg.colors.filter((c) => c !== "unspecified");
  const colorSim =
    lostColors.length > 0 && foundColors.length > 0 ? jaccardSimilarity(lostColors, foundColors) : 50;

  let colorConflictPenalty = 0;
  if (lostColors.length > 0 && foundColors.length > 0 && colorSim === 0) {
    // Explicit conflicting primary colors (e.g., black vs white) should significantly reduce visual score
    colorConflictPenalty = 25;
  }

  for (const c of lostColors) {
    if (foundColors.includes(c)) sharedVisualAttributes.push(`Color: ${c}`);
  }

  const brandSim =
    lostImg.brands.length > 0 && foundImg.brands.length > 0
      ? jaccardSimilarity(lostImg.brands, foundImg.brands)
      : 60;
  for (const b of lostImg.brands) {
    if (foundImg.brands.includes(b)) sharedVisualAttributes.push(`Brand: ${b}`);
  }

  const featureSim =
    lostImg.distinctiveFeatures.length > 0 && foundImg.distinctiveFeatures.length > 0
      ? jaccardSimilarity(lostImg.distinctiveFeatures, foundImg.distinctiveFeatures)
      : 45;
  for (const f of lostImg.distinctiveFeatures) {
    if (foundImg.distinctiveFeatures.some((ff) => ff.toLowerCase().includes(f.toLowerCase()) || f.toLowerCase().includes(ff.toLowerCase()))) {
      sharedVisualAttributes.push(`Feature: ${f}`);
    }
  }

  const materialMatch = lostImg.material === foundImg.material ? 95 : 45;
  if (lostImg.material === foundImg.material) {
    sharedVisualAttributes.push(`Material: ${lostImg.material}`);
  }

  const rawScore = Math.round(colorSim * 0.35 + brandSim * 0.25 + featureSim * 0.25 + materialMatch * 0.15);
  const score = Math.max(0, Math.min(100, rawScore - colorConflictPenalty));
  return {
    score,
    sharedVisualAttributes: Array.from(new Set(sharedVisualAttributes)),
  };
}

export function computeDescriptionSimilarity(
  lostDesc: DescriptionAnalysisOutput | undefined,
  foundDesc: DescriptionAnalysisOutput | undefined,
  lostRawText: string,
  foundRawText: string
): { score: number; sharedTokens: string[] } {
  const tokensA = lostDesc?.normalizedTokens ?? normalizeTokens(lostRawText);
  const tokensB = foundDesc?.normalizedTokens ?? normalizeTokens(foundRawText);

  const setB = new Set(tokensB);
  const sharedTokens = tokensA.filter((t) => setB.has(t));

  // Weighted overlap (dice-like for better recall on varying length descriptions)
  const dice = tokensA.length + tokensB.length > 0 ? ((2 * sharedTokens.length) / (tokensA.length + tokensB.length)) * 100 : 0;
  const boost = Math.min(20, sharedTokens.length * 4);
  const score = Math.min(100, Math.round(dice * 0.85 + boost));

  return { score, sharedTokens: Array.from(new Set(sharedTokens)).slice(0, 8) };
}

export function getCandidateBand(score: number): CandidateBand {
  if (score >= 85) return "HIGH_PRIORITY";
  if (score >= 65) return "POTENTIAL";
  return "LOW_PRIORITY";
}

export function evaluateMatchCandidate(
  lost: LostReport,
  found: FoundReport,
  weights: MatchingWeights = DEFAULT_MATCHING_WEIGHTS
): CandidateEvaluation {
  // Category compatibility check
  const sameCategory = lost.category === found.category;
  const compatibleOther = lost.category === "other" || found.category === "other";
  if (!sameCategory && !compatibleOther) {
    return {
      lostReportId: lost.id,
      foundReportId: found.id,
      compatible: false,
      matchingAttributes: [],
      explanation: `Eliminated: incompatible categories (${lost.category} vs ${found.category}).`,
      breakdown: {
        visualSimilarity: 0,
        descriptionSimilarity: 0,
        locationRelevance: 0,
        timeRelevance: 0,
        categoryCompatibility: 0,
        overallScore: 0,
        band: "LOW_PRIORITY",
        weightsUsed: weights,
      },
    };
  }

  const categoryCompatibility = sameCategory ? 100 : 60;
  const visual = computeVisualSimilarity(lost.imageAnalysis, found.imageAnalysis);
  const desc = computeDescriptionSimilarity(
    lost.descriptionAnalysis,
    found.descriptionAnalysis,
    `${lost.itemName} ${lost.description}`,
    `${found.itemName} ${found.description}`
  );
  const locTime = runLocationTimeAgent({
    lostZone: lost.campusZone,
    lostLocationText: lost.location,
    dateLost: lost.dateLost,
    timeLost: lost.timeLost,
    foundZone: found.campusZone,
    foundLocationText: found.location,
    dateFound: found.dateFound,
    timeFound: found.timeFound,
  });

  const overallScore = Math.round(
    visual.score * weights.visual +
      desc.score * weights.description +
      locTime.locationScore * weights.location +
      locTime.timeScore * weights.time +
      categoryCompatibility * weights.category
  );

  const band = getCandidateBand(overallScore);
  const matchingAttributes = Array.from(
    new Set([
      ...visual.sharedVisualAttributes,
      ...desc.sharedTokens.slice(0, 4).map((t) => `Keyword: ${t}`),
      ...(locTime.campusZoneMatch ? [`Same zone: ${lost.campusZone}`] : []),
    ])
  );

  const explanation = `Candidate match (${band.replace("_", " ")} — ${overallScore}/100 candidate score, not proof of ownership). ${
    visual.sharedVisualAttributes.length > 0
      ? `Visual analysis aligned on ${visual.sharedVisualAttributes.slice(0, 3).join(", ")}. `
      : "No strong visual attribute overlap detected. "
  }${
    desc.sharedTokens.length > 0
      ? `Description overlap includes "${desc.sharedTokens.slice(0, 4).join('", "')}". `
      : ""
  }${locTime.explanation}`;

  return {
    lostReportId: lost.id,
    foundReportId: found.id,
    compatible: true,
    matchingAttributes,
    explanation,
    breakdown: {
      visualSimilarity: visual.score,
      descriptionSimilarity: desc.score,
      locationRelevance: locTime.locationScore,
      timeRelevance: locTime.timeScore,
      categoryCompatibility,
      overallScore,
      band,
      weightsUsed: weights,
    },
  };
}
