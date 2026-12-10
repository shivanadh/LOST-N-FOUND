import crypto from "node:crypto";
import { describe, expect, it } from "vitest";
import { POST as loginPost } from "@/app/api/auth/login/route";
import { POST as demoScenarioPost } from "@/app/api/demo/scenario/route";
import { canTransitionStatus } from "@/lib/agents/recovery-coordinator";
import { isHttpsRequest } from "@/lib/api-auth";
import {
  checkRateLimit,
  hashPasswordAsync,
  sanitizeFoundReportForPublic,
  signSessionToken,
  verifyPasswordAsync,
  verifySessionToken,
} from "@/lib/security";
import { createFoundReportSchema, createLostReportSchema, validateImageUploadDataUrl } from "@/lib/validation";
import type { FoundReport } from "@/types";

describe("Security, Sanitization & Validation", () => {
  it("strips privateVerificationDetails from public found reports", () => {
    const report: FoundReport = {
      id: "f-sec-1",
      userId: "u-2",
      userName: "Maya",
      itemName: "Leather Wallet",
      category: "wallet",
      description: "Brown leather wallet found near cafe",
      dateFound: "2026-12-10",
      timeFound: "14:00",
      location: "Student Union",
      campusZone: "student_union",
      imageUrls: [],
      visibleCharacteristics: ["brown leather"],
      privateVerificationDetails: [
        { questionHint: "Secret card?", expectedAnswer: "Metro Pass 9988" },
      ],
      status: "SUBMITTED",
      createdAt: "2026-12-10T14:00:00Z",
      updatedAt: "2026-12-10T14:00:00Z",
    };

    const sanitized = sanitizeFoundReportForPublic(report);
    expect("privateVerificationDetails" in sanitized).toBe(false);
    expect(sanitized.hasPrivateVerification).toBe(true);
  });

  it("signs and verifies session tokens and rejects tampered tokens", () => {
    const token = signSessionToken({
      id: "u-1",
      email: "test@university.edu",
      name: "Test User",
      role: "student",
    });
    const payload = verifySessionToken(token);
    expect(payload?.userId).toBe("u-1");
    expect(payload?.role).toBe("student");

    const tampered = `${token.slice(0, -3)}xxx`;
    expect(verifySessionToken(tampered)).toBeNull();
  });

  it("rejects invalid image formats and empty descriptions", () => {
    expect(validateImageUploadDataUrl("data:image/svg+xml;base64,PHN2Zz4=").valid).toBe(false);
    expect(validateImageUploadDataUrl("data:image/png;base64,iVBORw0KGgo=").valid).toBe(true);

    const badLost = createLostReportSchema.safeParse({
      itemName: "Keys",
      category: "keys",
      description: "short",
      dateLost: "2026-12-10",
      timeLost: "10:00",
      location: "Quad",
      campusZone: "quad_plaza",
    });
    expect(badLost.success).toBe(false);

    const badFound = createFoundReportSchema.safeParse({
      itemName: "Keys",
      category: "keys",
      description: "Set of three brass keys found on bench",
      dateFound: "2026-12-10",
      timeFound: "10:00",
      location: "Quad",
      campusZone: "quad_plaza",
      privateVerificationDetails: [], // must have at least 1
    });
    expect(badFound.success).toBe(false);
  });

  it("enforces valid investigation state machine transitions", () => {
    expect(canTransitionStatus("SUBMITTED", "ANALYSING")).toBe(true);
    expect(canTransitionStatus("RECOVERY_SCHEDULED", "RECOVERED")).toBe(true);
    expect(canTransitionStatus("CLOSED", "VERIFIED")).toBe(false);
  });

  it("hashes and verifies passwords with salted scrypt", async () => {
    const hash = await hashPasswordAsync("StrongPass!2026");
    expect(hash).not.toContain("StrongPass!2026");
    expect(await verifyPasswordAsync("StrongPass!2026", hash)).toBe(true);
    expect(await verifyPasswordAsync("WrongPass", hash)).toBe(false);
  });

  it("enforces sliding-window rate limits", () => {
    const key = `test-rl-${Date.now()}`;
    expect(checkRateLimit(key, 2, 60_000).allowed).toBe(true);
    expect(checkRateLimit(key, 2, 60_000).allowed).toBe(true);
    expect(checkRateLimit(key, 2, 60_000).allowed).toBe(false);
  });

  it("blocks local JSON fallback when NEXT_PUBLIC_DEMO_MODE=false without Firebase", async () => {
    const prev = process.env.NEXT_PUBLIC_DEMO_MODE;
    process.env.NEXT_PUBLIC_DEMO_MODE = "false";
    try {
      const { readDatabase } = await import("@/lib/store");
      expect(() => readDatabase()).toThrow(/Production persistence error/i);
    } finally {
      if (prev === undefined) delete process.env.NEXT_PUBLIC_DEMO_MODE;
      else process.env.NEXT_PUBLIC_DEMO_MODE = prev;
    }
  });

  it("rejects expired session tokens", () => {
    const expiredPayload = Buffer.from(
      JSON.stringify({ userId: "u-1", email: "a@b.edu", name: "A", role: "student", exp: Date.now() - 10_000 }),
      "utf8"
    ).toString("base64url");
    const sig = crypto.createHmac("sha256", "dev-local-session-key").update(expiredPayload).digest("base64url");
    expect(verifySessionToken(`${expiredPayload}.${sig}`)).toBeNull();
  });

  it("rejects oversized (>3.5MB) base64 images and untrusted https URLs, while allowing trusted storage URLs", () => {
    const oversizedB64 = "A".repeat(5_000_000);
    expect(validateImageUploadDataUrl(`data:image/png;base64,${oversizedB64}`).valid).toBe(false);
    expect(validateImageUploadDataUrl("https://evil.example.com/pixel.png").valid).toBe(false);
    expect(validateImageUploadDataUrl("https://firebasestorage.googleapis.com/v0/b/demo/o/img.png").valid).toBe(true);
    expect(validateImageUploadDataUrl("https://res.cloudinary.com/demo/image/upload/sample.jpg").valid).toBe(true);
  });

  it("sets Secure cookie flag only on HTTPS requests", () => {
    expect(isHttpsRequest(new Request("https://lost-and-found.vercel.app/api/auth/login"))).toBe(true);
    expect(isHttpsRequest(new Request("http://localhost:3000/api/auth/login"))).toBe(false);
  });

  it("blocks POST /api/demo/scenario when NEXT_PUBLIC_DEMO_MODE=false and rate-limits login", async () => {
    const prev = process.env.NEXT_PUBLIC_DEMO_MODE;
    process.env.NEXT_PUBLIC_DEMO_MODE = "false";
    try {
      const res = await demoScenarioPost(new Request("http://localhost:3000/api/demo/scenario", { method: "POST" }));
      expect(res.status).toBe(403);
    } finally {
      if (prev === undefined) delete process.env.NEXT_PUBLIC_DEMO_MODE;
      else process.env.NEXT_PUBLIC_DEMO_MODE = prev;
    }

    const uniqueIp = `192.0.2.${Math.floor(10 + Math.random() * 200)}`;
    let lastStatus = 200;
    for (let i = 0; i < 22; i++) {
      const res = await loginPost(
        new Request("http://localhost:3000/api/auth/login", {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-forwarded-for": uniqueIp },
          body: JSON.stringify({ email: "nonexistent@university.edu", password: "wrongpassword" }),
        })
      );
      lastStatus = res.status;
    }
    expect(lastStatus).toBe(429);
  });
});
