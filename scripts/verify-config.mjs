import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const envPath = path.join(root, ".env.local");

function parseEnvFile(filePath) {
  if (!fs.existsSync(filePath)) return {};
  const lines = fs.readFileSync(filePath, "utf8").split(/\r?\n/);
  const result = {};
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eqIdx = trimmed.indexOf("=");
    if (eqIdx === -1) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    const val = trimmed.slice(eqIdx + 1).trim();
    result[key] = val;
  }
  return result;
}

const fileEnv = parseEnvFile(envPath);
const getVal = (k) => (process.env[k] ?? fileEnv[k] ?? "").trim();

console.log("\n=== The Lost & Found Detective — Configuration Verification ===\n");
console.log(`.env.local present : ${fs.existsSync(envPath) ? "YES" : "NO (running in Demo Mode defaults)"}`);
console.log(`firestore.rules    : ${fs.existsSync(path.join(root, "firestore.rules")) ? "YES" : "MISSING"}`);
console.log(`storage.rules      : ${fs.existsSync(path.join(root, "storage.rules")) ? "YES" : "MISSING"}\n`);

const checks = [
  { key: "GEMINI_API_KEY", requiredForProd: true },
  { key: "GEMINI_MODEL", requiredForProd: false },
  { key: "NEXT_PUBLIC_FIREBASE_API_KEY", requiredForProd: true },
  { key: "NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN", requiredForProd: true },
  { key: "NEXT_PUBLIC_FIREBASE_PROJECT_ID", requiredForProd: true },
  { key: "NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET", requiredForProd: true },
  { key: "NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID", requiredForProd: false },
  { key: "NEXT_PUBLIC_FIREBASE_APP_ID", requiredForProd: false },
  { key: "NEXT_PUBLIC_FIREBASE_VAPID_KEY", requiredForProd: false },
  { key: "NEXT_PUBLIC_GOOGLE_MAPS_API_KEY", requiredForProd: false },
  { key: "SESSION_SECRET", requiredForProd: true },
];

let missingProd = 0;
for (const c of checks) {
  const val = getVal(c.key);
  const status = val.length > 0 ? "SET" : c.requiredForProd ? "MISSING (required for live prod)" : "UNSET (optional)";
  if (c.requiredForProd && val.length === 0) missingProd++;
  console.log(`- ${c.key.padEnd(40)} : ${status}`);
}

if (getVal("NEXT_PUBLIC_GEMINI_API_KEY")) {
  console.error("\n[SECURITY ERROR] NEXT_PUBLIC_GEMINI_API_KEY must NOT be set. Use server-only GEMINI_API_KEY.");
  process.exitCode = 1;
}

const demoMode = getVal("NEXT_PUBLIC_DEMO_MODE");
console.log(`\nNEXT_PUBLIC_DEMO_MODE : ${demoMode || "(unset -> auto Demo Mode until keys provided)"}`);

if (demoMode === "false" && missingProd > 0) {
  console.error(
    `\n[ERROR] NEXT_PUBLIC_DEMO_MODE=false is set, but ${missingProd} required production variable(s) are missing.`
  );
  process.exitCode = 1;
} else if (missingProd === 0) {
  console.log("\n[OK] All required Google Cloud & Security variables are configured for live production mode.");
} else {
  console.log("\n[DEMO MODE] App will run in clearly labelled DEMO MODE with deterministic fallbacks.");
}
