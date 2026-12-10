import type { GoogleServicesStatus } from "@/types";

export interface StartupDiagnostics {
  explicitProductionMode: boolean;
  isProductionReady: boolean;
  missingForProduction: string[];
  warnings: string[];
}

export function getGoogleServicesStatus(): GoogleServicesStatus {
  const geminiConfigured = Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim().length > 0);
  const firebaseConfigured = Boolean(
    process.env.NEXT_PUBLIC_FIREBASE_API_KEY?.trim() &&
      process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID?.trim() &&
      process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN?.trim()
  );
  const storageConfigured = Boolean(firebaseConfigured && process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET?.trim());
  const fcmConfigured = Boolean(
    firebaseConfigured &&
      process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID?.trim() &&
      process.env.NEXT_PUBLIC_FIREBASE_VAPID_KEY?.trim()
  );
  const mapsConfigured = Boolean(
    process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY && process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY.trim().length > 0
  );

  const explicitDemo = process.env.NEXT_PUBLIC_DEMO_MODE;
  const demoMode = explicitDemo === "true" || (explicitDemo !== "false" && (!firebaseConfigured || !geminiConfigured));

  return {
    demoMode,
    repositoryMode: firebaseConfigured ? "firestore" : "local_demo_json",
    geminiConfigured,
    firebaseConfigured,
    firestoreConfigured: firebaseConfigured,
    storageConfigured,
    fcmConfigured,
    mapsConfigured,
  };
}

export function getStartupDiagnostics(): StartupDiagnostics {
  const status = getGoogleServicesStatus();
  const explicitProductionMode = process.env.NEXT_PUBLIC_DEMO_MODE === "false";
  const missingForProduction: string[] = [];
  const warnings: string[] = [];

  if (!status.geminiConfigured) missingForProduction.push("GEMINI_API_KEY");
  if (!process.env.NEXT_PUBLIC_FIREBASE_API_KEY?.trim()) missingForProduction.push("NEXT_PUBLIC_FIREBASE_API_KEY");
  if (!process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN?.trim()) missingForProduction.push("NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN");
  if (!process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID?.trim()) missingForProduction.push("NEXT_PUBLIC_FIREBASE_PROJECT_ID");
  if (!process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET?.trim()) missingForProduction.push("NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET");

  const sessionSecret = process.env.SESSION_SECRET?.trim();
  if (!sessionSecret || sessionSecret.includes("dev-lost-and-found")) {
    missingForProduction.push("SESSION_SECRET");
  }

  if (process.env.NEXT_PUBLIC_GEMINI_API_KEY) {
    warnings.push("SECURITY WARNING: NEXT_PUBLIC_GEMINI_API_KEY is set; Gemini keys must remain server-only (GEMINI_API_KEY).");
  }

  if (explicitProductionMode && missingForProduction.length > 0) {
    warnings.push(
      `Production mode (NEXT_PUBLIC_DEMO_MODE=false) is active, but required credentials are missing: ${missingForProduction.join(", ")}.`
    );
  }

  return {
    explicitProductionMode,
    isProductionReady: explicitProductionMode && missingForProduction.length === 0,
    missingForProduction,
    warnings,
  };
}

export function getGeminiModel(): string {
  return process.env.GEMINI_MODEL?.trim() || "gemini-3.5-flash-lite";
}
