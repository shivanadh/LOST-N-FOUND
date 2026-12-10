import { NextResponse } from "next/server";
import { getGoogleServicesStatus, getStartupDiagnostics } from "@/lib/config";
import { readDatabase } from "@/lib/store";

export async function GET() {
  const services = getGoogleServicesStatus();
  const diagnostics = getStartupDiagnostics();
  let counts = {
    lostReports: 0,
    foundReports: 0,
    matches: 0,
    investigations: 0,
    recovered: 0,
  };

  try {
    const db = readDatabase();
    counts = {
      lostReports: db.lostReports.length,
      foundReports: db.foundReports.length,
      matches: db.matches.length,
      investigations: db.investigations.length,
      recovered: db.recoveryRecords.filter((r) => r.status === "RECOVERED").length,
    };
  } catch {
    // Production mode missing Firebase credentials; diagnostics will report it
  }

  return NextResponse.json({
    status: diagnostics.explicitProductionMode && !diagnostics.isProductionReady ? "degraded" : "ok",
    services,
    diagnostics,
    counts,
  });
}
