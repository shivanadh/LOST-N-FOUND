import { describe, expect, it } from "vitest";
import { normalizeTokens } from "@/lib/agents/description-analysis";
import { runLocationTimeAgent } from "@/lib/agents/location-time";
import { evaluateMatchCandidate, getCandidateBand } from "@/lib/agents/match-detection";
import { DEFAULT_MATCHING_WEIGHTS } from "@/lib/constants";
import type { FoundReport, LostReport } from "@/types";

const baseLost: LostReport = {
  id: "l-1",
  userId: "u-1",
  userName: "Aarav",
  itemName: "Black Wireless Earbuds Case",
  category: "earbuds_headphones",
  description: "Matte black airpods charging case with scratch on lid",
  dateLost: "2026-12-10",
  timeLost: "10:00",
  location: "Central Library 2nd Floor",
  campusZone: "central_library",
  imageUrls: [],
  distinguishingFeatures: ["matte black", "scratch"],
  status: "SUBMITTED",
  createdAt: "2026-12-10T10:00:00Z",
  updatedAt: "2026-12-10T10:00:00Z",
};

const baseFound: FoundReport = {
  id: "f-1",
  userId: "u-2",
  userName: "Maya",
  itemName: "Matte Black Earbuds Charging Case",
  category: "earbuds_headphones",
  description: "Found matte black wireless earbuds case with lid scratch at library",
  dateFound: "2026-12-10",
  timeFound: "11:30",
  location: "Central Library Desk 12",
  campusZone: "central_library",
  imageUrls: [],
  visibleCharacteristics: ["matte black", "scratch"],
  privateVerificationDetails: [{ questionHint: "Device name?", expectedAnswer: "Aarav Pods" }],
  status: "SUBMITTED",
  createdAt: "2026-12-10T11:30:00Z",
  updatedAt: "2026-12-10T11:30:00Z",
};

describe("Matching Engine & Agents 2, 3, 4", () => {
  it("normalizes synonyms consistently", () => {
    const tokensA = normalizeTokens("Lost my black airpods near library");
    const tokensB = normalizeTokens("Found black wireless earbuds in library");
    expect(tokensA).toContain("earbuds");
    expect(tokensB).toContain("earbuds");
  });

  it("eliminates incompatible categories immediately", () => {
    const walletFound: FoundReport = { ...baseFound, category: "wallet", itemName: "Brown Wallet" };
    const result = evaluateMatchCandidate(baseLost, walletFound, DEFAULT_MATCHING_WEIGHTS);
    expect(result.compatible).toBe(false);
    expect(result.breakdown.overallScore).toBe(0);
  });

  it("scores compatible same-zone recent items with high priority or potential band", () => {
    const result = evaluateMatchCandidate(baseLost, baseFound, DEFAULT_MATCHING_WEIGHTS);
    expect(result.compatible).toBe(true);
    expect(result.breakdown.locationRelevance).toBe(96);
    expect(result.breakdown.timeRelevance).toBe(97);
    expect(result.breakdown.overallScore).toBeGreaterThanOrEqual(65);
  });

  it("assigns correct candidate bands", () => {
    expect(getCandidateBand(90)).toBe("HIGH_PRIORITY");
    expect(getCandidateBand(85)).toBe("HIGH_PRIORITY");
    expect(getCandidateBand(72)).toBe("POTENTIAL");
    expect(getCandidateBand(65)).toBe("POTENTIAL");
    expect(getCandidateBand(64)).toBe("LOW_PRIORITY");
  });

  it("penalizes found timestamps significantly earlier than lost timestamps", () => {
    const res = runLocationTimeAgent({
      lostZone: "central_library",
      lostLocationText: "Library",
      dateLost: "2026-12-10",
      timeLost: "15:00",
      foundZone: "central_library",
      foundLocationText: "Library",
      dateFound: "2026-12-10",
      timeFound: "08:00",
    });
    expect(res.timeScore).toBe(20);
    expect(res.timeDeltaHours).toBeLessThan(0);
  });

  it("applies color conflict penalty when primary colors explicitly disagree", () => {
    const blackLost: LostReport = {
      ...baseLost,
      imageAnalysis: {
        mode: "deterministic_fallback",
        probableCategory: "earbuds_headphones",
        colors: ["black"],
        brands: [],
        shape: "case",
        material: "plastic",
        patterns: ["solid"],
        distinctiveFeatures: [],
        qualityIssues: [],
        summary: "black",
        confidence: 80,
      },
    };
    const whiteFound: FoundReport = {
      ...baseFound,
      imageAnalysis: {
        mode: "deterministic_fallback",
        probableCategory: "earbuds_headphones",
        colors: ["white"],
        brands: [],
        shape: "case",
        material: "plastic",
        patterns: ["solid"],
        distinctiveFeatures: [],
        qualityIssues: [],
        summary: "white",
        confidence: 80,
      },
    };
    const result = evaluateMatchCandidate(blackLost, whiteFound, DEFAULT_MATCHING_WEIGHTS);
    expect(result.breakdown.visualSimilarity).toBeLessThan(40);
  });
});
