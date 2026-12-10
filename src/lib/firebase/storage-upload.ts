"use client";

import { getDownloadURL, ref, uploadString } from "firebase/storage";
import { getFirebaseStorage } from "./client";

/**
 * Uploads a validated image Data URL to Firebase Storage under `reports/{userId}/{reportId}/{filename}`
 * when Firebase Storage is configured; otherwise returns the validated Data URL for Demo Mode.
 */
export async function uploadReportImage(
  dataUrl: string,
  userId: string,
  reportId: string,
  index: number
): Promise<{ url: string; storedInFirebase: boolean }> {
  const storage = getFirebaseStorage();
  if (!storage || !dataUrl.startsWith("data:image/")) {
    return { url: dataUrl, storedInFirebase: false };
  }

  try {
    const ext = dataUrl.includes("image/png") ? "png" : dataUrl.includes("image/webp") ? "webp" : "jpg";
    const storageRef = ref(storage, `reports/${userId}/${reportId}/photo-${index + 1}.${ext}`);
    await uploadString(storageRef, dataUrl, "data_url");
    const downloadUrl = await getDownloadURL(storageRef);
    return { url: downloadUrl, storedInFirebase: true };
  } catch {
    return { url: dataUrl, storedInFirebase: false };
  }
}
