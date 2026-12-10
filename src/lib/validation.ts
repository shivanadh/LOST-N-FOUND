import { z } from "zod";

export const itemCategorySchema = z.enum([
  "college_id",
  "smartphone",
  "laptop",
  "wallet",
  "earbuds_headphones",
  "watch",
  "books_notebooks",
  "bag",
  "keys",
  "accessories",
  "other",
]);

export const createLostReportSchema = z.object({
  itemName: z.string().trim().min(2, "Item name must be at least 2 characters").max(120),
  category: itemCategorySchema,
  description: z.string().trim().min(10, "Please provide at least 10 characters of description").max(2000),
  dateLost: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid date format (YYYY-MM-DD)"),
  timeLost: z.string().regex(/^\d{2}:\d{2}$/, "Invalid time format (HH:MM)"),
  location: z.string().trim().min(2, "Location is required").max(200),
  campusZone: z.string().trim().min(2, "Campus zone is required"),
  imageUrls: z.array(z.string().max(4_000_000)).max(4, "Maximum 4 images allowed").default([]),
  distinguishingFeatures: z.array(z.string().trim().min(1).max(150)).max(10).default([]),
  rewardInfo: z.string().trim().max(200).optional(),
});

export const privateVerificationDetailSchema = z.object({
  questionHint: z.string().trim().min(3, "Question prompt is required").max(250),
  expectedAnswer: z.string().trim().min(1, "Expected answer is required").max(250),
});

export const createFoundReportSchema = z.object({
  itemName: z.string().trim().min(2, "Item name must be at least 2 characters").max(120),
  category: itemCategorySchema,
  description: z.string().trim().min(10, "Please provide at least 10 characters of description").max(2000),
  dateFound: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid date format (YYYY-MM-DD)"),
  timeFound: z.string().regex(/^\d{2}:\d{2}$/, "Invalid time format (HH:MM)"),
  location: z.string().trim().min(2, "Location is required").max(200),
  campusZone: z.string().trim().min(2, "Campus zone is required"),
  imageUrls: z.array(z.string().max(4_000_000)).max(4, "Maximum 4 images allowed").default([]),
  visibleCharacteristics: z.array(z.string().trim().min(1).max(150)).max(10).default([]),
  additionalObservations: z.string().trim().max(1000).optional(),
  privateVerificationDetails: z
    .array(privateVerificationDetailSchema)
    .min(1, "Provide at least 1 private verification detail to prevent false claims")
    .max(5),
});

export const submitVerificationSchema = z.object({
  answers: z
    .array(
      z.object({
        questionId: z.string().min(1),
        answer: z.string().trim().min(1, "Answer cannot be empty").max(500),
      })
    )
    .min(1),
});

export const adminReviewSchema = z.object({
  decision: z.enum(["APPROVE", "REJECT", "SCHEDULE_RECOVERY", "MARK_RECOVERED"]),
  handoverLocation: z.string().trim().min(2).max(200).optional(),
  scheduledAt: z.string().optional(),
  notes: z.string().trim().max(1000).optional(),
});

export const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
});

export const signupSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().email(),
  password: z.string().min(6),
  department: z.string().trim().max(100).optional(),
  studentId: z.string().trim().max(40).optional(),
});

const TRUSTED_IMAGE_URL_PREFIXES = [
  "/demo-items/",
  "https://firebasestorage.googleapis.com/",
  "https://storage.googleapis.com/",
  "https://res.cloudinary.com/",
];

export function validateImageUploadDataUrl(dataUrl: string): { valid: boolean; error?: string } {
  if (TRUSTED_IMAGE_URL_PREFIXES.some((prefix) => dataUrl.startsWith(prefix))) {
    return { valid: true };
  }
  const match = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
  if (!match) {
    return {
      valid: false,
      error: "Unsupported image format or untrusted URL. Use JPEG, PNG, WebP, or trusted storage.",
    };
  }
  const base64Length = match[2].length;
  const approxBytes = (base64Length * 3) / 4;
  if (approxBytes > 3.5 * 1024 * 1024) {
    return { valid: false, error: "Image exceeds 3.5 MB size limit." };
  }
  return { valid: true };
}

export function validateImageList(urls: string[]): string | null {
  for (const img of urls) {
    const check = validateImageUploadDataUrl(img);
    if (!check.valid) return check.error ?? "Invalid image upload";
  }
  return null;
}
