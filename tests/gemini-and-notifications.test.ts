import { beforeEach, describe, expect, it, vi } from "vitest";
import { buildNotificationIfUnique } from "@/lib/agents/notification-agent";
import type { NotificationItem } from "@/types";

const generateContentMock = vi.fn();

vi.mock("@google/genai", () => ({
  GoogleGenAI: class {
    models = {
      generateContent: generateContentMock,
    };
  },
}));

describe("Gemini Client Retries, Malformed JSON & Notification Deduplication", () => {
  beforeEach(() => {
    generateContentMock.mockReset();
    process.env.GEMINI_API_KEY = "test-key-for-mocked-unit-test";
  });

  it("parses markdown-fenced JSON from Gemini cleanly", async () => {
    generateContentMock.mockResolvedValueOnce({
      text: '```json\n{"probableCategory":"wallet","confidence":91}\n```',
    });

    const { callGeminiJson } = await import("@/lib/agents/gemini-client");
    const res = await callGeminiJson<{ probableCategory: string; confidence: number }>("Analyze wallet", {
      maxRetries: 1,
    });
    expect(res.usedGemini).toBe(true);
    expect(res.retries).toBe(0);
    expect(res.data?.probableCategory).toBe("wallet");
  });

  it("retries and falls back gracefully on malformed JSON or API failure", async () => {
    generateContentMock.mockResolvedValue({
      text: "{not valid json",
    });

    const { callGeminiJson } = await import("@/lib/agents/gemini-client");
    const res = await callGeminiJson<{ ok: boolean }>("Analyze item", { maxRetries: 2 });
    expect(res.usedGemini).toBe(false);
    expect(res.data).toBeNull();
    expect(res.retries).toBe(2);
    expect(res.error).toBeDefined();
    expect(generateContentMock).toHaveBeenCalledTimes(3);
  });

  it("retries and falls back gracefully on timeout / rejected call", async () => {
    generateContentMock.mockRejectedValue(new Error("Network timeout"));

    const { callGeminiJson } = await import("@/lib/agents/gemini-client");
    const res = await callGeminiJson<{ ok: boolean }>("Analyze item", { maxRetries: 1 });
    expect(res.usedGemini).toBe(false);
    expect(res.retries).toBe(1);
    expect(res.error).toContain("Network timeout");
  });

  it("deduplicates identical notifications while allowing distinct ones", () => {
    const existing: NotificationItem[] = [];
    const first = buildNotificationIfUnique(existing, {
      userId: "u-1",
      type: "POTENTIAL_MATCH",
      title: "Match Found",
      message: "88/100 match for wallet",
      relatedMatchId: "m-1",
    });
    expect(first).not.toBeNull();
    existing.push(first!);

    const duplicate = buildNotificationIfUnique(existing, {
      userId: "u-1",
      type: "POTENTIAL_MATCH",
      title: "Match Found",
      message: "88/100 match for wallet",
      relatedMatchId: "m-1",
    });
    expect(duplicate).toBeNull();

    const distinct = buildNotificationIfUnique(existing, {
      userId: "u-1",
      type: "RECOVERY_APPROVED",
      title: "Approved",
      message: "Ready for pickup",
      relatedMatchId: "m-1",
    });
    expect(distinct).not.toBeNull();
  });
});
