import { CAMPUS_ZONES } from "@/lib/constants";
import type { LocationTimeOutput } from "@/types";

export interface LocationTimeInput {
  lostZone: string;
  lostLocationText: string;
  dateLost: string;
  timeLost: string;
  foundZone: string;
  foundLocationText: string;
  dateFound: string;
  timeFound: string;
}

export function runLocationTimeAgent(input: LocationTimeInput): LocationTimeOutput {
  const lostZoneInfo = CAMPUS_ZONES.find((z) => z.id === input.lostZone);
  const foundZoneInfo = CAMPUS_ZONES.find((z) => z.id === input.foundZone);

  let locationScore = 40;
  let campusZoneMatch = false;

  if (input.lostZone === input.foundZone) {
    locationScore = 96;
    campusZoneMatch = true;
  } else if (lostZoneInfo && lostZoneInfo.adjacentZones.includes(input.foundZone)) {
    locationScore = 76;
  } else if (foundZoneInfo && foundZoneInfo.adjacentZones.includes(input.lostZone)) {
    locationScore = 76;
  } else {
    // Check text overlap in location descriptions
    const lostWords = new Set(input.lostLocationText.toLowerCase().split(/\W+/).filter((w) => w.length > 2));
    const foundWords = input.foundLocationText.toLowerCase().split(/\W+/).filter((w) => w.length > 2);
    const overlap = foundWords.filter((w) => lostWords.has(w)).length;
    locationScore = overlap > 0 ? Math.min(82, 50 + overlap * 15) : 35;
  }

  // Time comparison
  const lostTs = Date.parse(`${input.dateLost}T${input.timeLost}:00`);
  const foundTs = Date.parse(`${input.dateFound}T${input.timeFound}:00`);
  let timeScore = 50;
  let timeDeltaHours = 0;

  if (!Number.isNaN(lostTs) && !Number.isNaN(foundTs)) {
    const diffHours = (foundTs - lostTs) / (1000 * 60 * 60);
    timeDeltaHours = Math.round(diffHours * 10) / 10;

    if (diffHours < -2) {
      // Found significantly before it was reported lost -> lower plausibility
      timeScore = 20;
    } else if (diffHours <= 3) {
      timeScore = 97;
    } else if (diffHours <= 12) {
      timeScore = 88;
    } else if (diffHours <= 24) {
      timeScore = 78;
    } else if (diffHours <= 72) {
      timeScore = 62;
    } else if (diffHours <= 168) {
      timeScore = 45;
    } else {
      timeScore = 28;
    }
  }

  const combinedRelevance = Math.round((locationScore + timeScore) / 2);

  const lostZoneLabel = lostZoneInfo?.shortName ?? input.lostZone;
  const foundZoneLabel = foundZoneInfo?.shortName ?? input.foundZone;

  let explanation = "";
  if (campusZoneMatch) {
    explanation = `Both reports occurred in the same campus zone (${lostZoneLabel}). `;
  } else if (locationScore >= 70) {
    explanation = `Reports occurred in adjacent campus zones (${lostZoneLabel} and ${foundZoneLabel}), consistent with normal campus foot traffic. `;
  } else {
    explanation = `Reports are in different campus zones (${lostZoneLabel} vs ${foundZoneLabel}). `;
  }

  if (timeDeltaHours < -2) {
    explanation += `Found timestamp is ${Math.abs(timeDeltaHours)}h earlier than reported lost time, reducing temporal plausibility.`;
  } else {
    explanation += `Found timestamp is ${Math.max(0, timeDeltaHours)}h after reported loss.`;
  }

  return {
    mode: "deterministic_fallback",
    locationScore,
    timeScore,
    combinedRelevance,
    campusZoneMatch,
    timeDeltaHours,
    explanation,
  };
}
