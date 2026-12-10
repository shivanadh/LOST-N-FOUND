import type {
  AgentExecutionMode,
  FoundReport,
  LostReport,
  VerificationAnswer,
  VerificationQuestion,
} from "@/types";
import { callGeminiJson, isGeminiAvailable } from "./gemini-client";
import { normalizeTokens } from "./description-analysis";

export function generateVerificationQuestions(found: FoundReport): VerificationQuestion[] {
  const questions: VerificationQuestion[] = [];

  // Derive questions from private verification details WITHOUT exposing expected answers!
  found.privateVerificationDetails.forEach((detail, idx) => {
    questions.push({
      id: `q-priv-${idx + 1}`,
      prompt: detail.questionHint,
      category: idx === 0 ? "feature" : "identifier",
    });
  });

  // Add category-specific fallback question if fewer than 2 questions exist
  if (questions.length < 2) {
    const categoryPrompts: Record<string, string> = {
      wallet: "Name at least one card, document, or unique item kept inside the wallet.",
      earbuds_headphones: "Describe any custom engraving, case sticker, or paired Bluetooth device name.",
      smartphone: "Describe the lock-screen wallpaper or any non-visible case/SIM detail.",
      laptop: "Describe any stickers, serial suffix, or login username shown on the device.",
      college_id: "Provide the exact student ID number or department printed on the card.",
      bag: "Name two specific items stored inside the main or front compartment.",
      keys: "Describe the exact number of keys and any keychain charm or tag.",
    };
    questions.push({
      id: `q-cat-${questions.length + 1}`,
      prompt:
        categoryPrompts[found.category] ??
        "Describe a specific non-public detail or hidden mark on the item that confirms ownership.",
      category: "contents",
    });
  }

  return questions;
}

export interface VerificationEvaluationResult {
  mode: AgentExecutionMode;
  evaluationScore: number;
  inconsistentFlags: string[];
  suspiciousClaim: boolean;
  aiRecommendation: "APPROVE_RECOMMENDED" | "MANUAL_REVIEW" | "REJECT_RECOMMENDED";
  aiEvaluationNotes: string;
  retries?: number;
  error?: string;
}

export async function evaluateVerificationResponses(
  lost: LostReport,
  found: FoundReport,
  questions: VerificationQuestion[],
  answers: VerificationAnswer[]
): Promise<VerificationEvaluationResult> {
  let geminiRetries: number | undefined;
  let geminiError: string | undefined;

  // Check Gemini first if configured
  if (isGeminiAvailable()) {
    const qaPairs = questions.map((q, idx) => ({
      question: q.prompt,
      claimantAnswer: answers.find((a) => a.questionId === q.id)?.answer ?? "",
      expectedPrivateEvidence: found.privateVerificationDetails[idx]?.expectedAnswer ?? "(general ownership check)",
    }));

    const prompt = `You are the Ownership Verification Agent. Compare claimant answers against private evidence for a ${found.category} ("${found.itemName}").
Lost report context: "${lost.description}"
QA Pairs: ${JSON.stringify(qaPairs)}

Return strict JSON:
{
  "evaluationScore": number (0 to 100),
  "inconsistentFlags": string[],
  "suspiciousClaim": boolean,
  "aiRecommendation": "APPROVE_RECOMMENDED" | "MANUAL_REVIEW" | "REJECT_RECOMMENDED",
  "aiEvaluationNotes": string
}`;

    const geminiRes = await callGeminiJson<Omit<VerificationEvaluationResult, "mode">>(prompt);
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

  // Deterministic evaluation against privateVerificationDetails
  const privateDetails = found.privateVerificationDetails;
  const inconsistentFlags: string[] = [];
  let totalPoints = 0;
  let maxPoints = 0;

  privateDetails.forEach((detail, idx) => {
    const q = questions[idx];
    const ans = answers.find((a) => a.questionId === q?.id)?.answer ?? "";
    const expectedTokens = normalizeTokens(detail.expectedAnswer);
    const answerTokens = normalizeTokens(ans);

    maxPoints += 100;
    if (answerTokens.length === 0) {
      inconsistentFlags.push(`No meaningful response provided for "${detail.questionHint}".`);
      return;
    }

    const exactSubstring = ans.toLowerCase().includes(detail.expectedAnswer.toLowerCase()) ||
      detail.expectedAnswer.toLowerCase().includes(ans.toLowerCase());

    if (exactSubstring) {
      totalPoints += 100;
    } else {
      const overlap = expectedTokens.filter((t) => answerTokens.includes(t)).length;
      const ratio = expectedTokens.length > 0 ? overlap / expectedTokens.length : 0;
      const pts = Math.round(ratio * 100);
      totalPoints += pts;
      if (pts < 40) {
        inconsistentFlags.push(`Answer to "${detail.questionHint}" did not match private evidence.`);
      }
    }
  });

  // Check supplementary answers if any
  if (maxPoints === 0) {
    maxPoints = 100;
    totalPoints = answers.some((a) => a.answer.trim().length > 8) ? 70 : 30;
  }

  const evaluationScore = Math.round((totalPoints / maxPoints) * 100);
  const suspiciousClaim = evaluationScore < 40 || inconsistentFlags.length >= 2;

  let aiRecommendation: VerificationEvaluationResult["aiRecommendation"] = "MANUAL_REVIEW";
  if (evaluationScore >= 75 && inconsistentFlags.length === 0) {
    aiRecommendation = "APPROVE_RECOMMENDED";
  } else if (suspiciousClaim) {
    aiRecommendation = "REJECT_RECOMMENDED";
  }

  const aiEvaluationNotes =
    aiRecommendation === "APPROVE_RECOMMENDED"
      ? `Claimant answers aligned strongly (${evaluationScore}%) with private verification evidence. Ready for administrator approval.`
      : aiRecommendation === "REJECT_RECOMMENDED"
        ? `Low verification alignment (${evaluationScore}%) with ${inconsistentFlags.length} inconsistency flag(s). Administrator review / rejection recommended.`
        : `Partial alignment (${evaluationScore}%). Manual administrator review recommended before handover.`;

  return {
    mode: "deterministic_fallback",
    evaluationScore,
    inconsistentFlags,
    suspiciousClaim,
    aiRecommendation,
    aiEvaluationNotes,
    retries: geminiRetries,
    error: geminiError,
  };
}
