import { initializeApp, getApps, type FirebaseApp } from "firebase/app";
import {
  collection,
  doc,
  getDocs,
  getFirestore,
  setDoc,
  type Firestore,
} from "firebase/firestore";
import type { DatabaseState } from "@/lib/seed-data";

function getServerFirebaseConfig() {
  return {
    apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
    authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
    projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
    storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
    messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
    appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
  };
}

export function isFirestoreRepoEnabled(): boolean {
  const cfg = getServerFirebaseConfig();
  return Boolean(cfg.apiKey && cfg.projectId && cfg.authDomain);
}

let cachedServerApp: FirebaseApp | null = null;

function getServerFirestore(): Firestore | null {
  if (!isFirestoreRepoEnabled()) return null;
  if (!cachedServerApp) {
    cachedServerApp =
      getApps().length > 0 ? getApps()[0] : initializeApp(getServerFirebaseConfig(), "lfd-server");
  }
  return getFirestore(cachedServerApp);
}

const COLLECTION_KEYS: (keyof DatabaseState)[] = [
  "users",
  "lostReports",
  "foundReports",
  "matches",
  "investigations",
  "verificationSessions",
  "notifications",
  "recoveryRecords",
  "auditLogs",
];

/**
 * Persists updated documents to Cloud Firestore when Firebase is configured.
 * Strips privateVerificationDetails from the public `foundReports` document and
 * stores them in the restricted `foundReports/{id}/privateEvidence/details` subcollection.
 */
export async function syncDatabaseToFirestore(state: DatabaseState): Promise<{ synced: boolean; error?: string }> {
  const db = getServerFirestore();
  if (!db) return { synced: false };

  try {
    for (const colName of COLLECTION_KEYS) {
      const items = state[colName] as unknown as Array<{ id: string; [key: string]: unknown }>;
      for (const item of items.slice(0, 25)) {
        if (colName === "foundReports") {
          const { privateVerificationDetails, ...publicDoc } = item;
          await setDoc(doc(db, "foundReports", item.id), publicDoc, { merge: true });
          if (privateVerificationDetails) {
            await setDoc(
              doc(db, "foundReports", item.id, "privateEvidence", "details"),
              { privateVerificationDetails },
              { merge: true }
            );
          }
        } else {
          await setDoc(doc(db, colName, item.id), item, { merge: true });
        }
      }
    }
    return { synced: true };
  } catch (err) {
    return {
      synced: false,
      error: err instanceof Error ? err.message : "Firestore sync failed",
    };
  }
}

export async function fetchCollectionFromFirestore<T>(colName: keyof DatabaseState): Promise<T[] | null> {
  const db = getServerFirestore();
  if (!db) return null;
  try {
    const snap = await getDocs(collection(db, colName));
    return snap.docs.map((d) => d.data() as T);
  } catch {
    return null;
  }
}
