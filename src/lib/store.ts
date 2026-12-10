import fs from "node:fs";
import path from "node:path";
import { isFirestoreRepoEnabled, syncDatabaseToFirestore } from "@/lib/firebase/firestore-repo";
import { createSeedData, type DatabaseState } from "./seed-data";

const DATA_DIR = path.join(process.cwd(), ".data");
const DB_FILE = path.join(DATA_DIR, "db.json");

let memoryState: DatabaseState | null = null;

function assertPersistenceAllowed(): void {
  const explicitProductionMode = process.env.NEXT_PUBLIC_DEMO_MODE === "false";
  if (explicitProductionMode && !isFirestoreRepoEnabled()) {
    throw new Error(
      "Production persistence error: NEXT_PUBLIC_DEMO_MODE=false requires valid Firebase/Firestore configuration. Local JSON fallback is disabled in production mode."
    );
  }
}

function ensureDataDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

export function readDatabase(): DatabaseState {
  assertPersistenceAllowed();

  if (memoryState) return memoryState;

  if (process.env.NEXT_PUBLIC_DEMO_MODE !== "false") {
    try {
      if (fs.existsSync(DB_FILE)) {
        const raw = fs.readFileSync(DB_FILE, "utf8");
        memoryState = JSON.parse(raw) as DatabaseState;
        return memoryState;
      }
    } catch {
      // Fall back to fresh seed in Demo Mode if file is corrupted
    }
  }

  memoryState = createSeedData();
  writeDatabase(memoryState);
  return memoryState;
}

export function writeDatabase(state: DatabaseState): void {
  assertPersistenceAllowed();
  memoryState = state;

  if (process.env.NEXT_PUBLIC_DEMO_MODE !== "false") {
    try {
      ensureDataDir();
      fs.writeFileSync(DB_FILE, JSON.stringify(state, null, 2), "utf8");
    } catch {
      // In read-only serverless environments, keep in memory
    }
  }

  if (isFirestoreRepoEnabled()) {
    void syncDatabaseToFirestore(state);
  }
}

export function resetDatabaseToSeed(): DatabaseState {
  assertPersistenceAllowed();
  const fresh = createSeedData();
  writeDatabase(fresh);
  return fresh;
}
