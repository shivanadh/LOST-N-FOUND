"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Lock, PlusCircle } from "lucide-react";
import { useAuth } from "@/components/AuthContext";
import { ImageUploadField } from "@/components/ImageUploadField";
import { CAMPUS_ZONES, ITEM_CATEGORIES } from "@/lib/constants";
import { uploadReportImage } from "@/lib/firebase/storage-upload";
import type { ItemCategory, PrivateVerificationDetail } from "@/types";

export default function ReportFoundPage() {
  const router = useRouter();
  const { user, toast, refreshNotifications } = useAuth();

  const today = new Date().toISOString().slice(0, 10);
  const [itemName, setItemName] = useState("");
  const [category, setCategory] = useState<ItemCategory>("earbuds_headphones");
  const [description, setDescription] = useState("");
  const [dateFound, setDateFound] = useState(today);
  const [timeFound, setTimeFound] = useState("12:15");
  const [campusZone, setCampusZone] = useState(CAMPUS_ZONES[0].id);
  const [location, setLocation] = useState("");
  const [visibleText, setVisibleText] = useState("");
  const [additionalObservations, setAdditionalObservations] = useState("");
  const [imageUrls, setImageUrls] = useState<string[]>([]);
  const [privateDetails, setPrivateDetails] = useState<PrivateVerificationDetail[]>([
    { questionHint: "Describe a non-public detail or item inside/on it", expectedAnswer: "" },
  ]);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!user) {
      toast("Please sign in first (or use Demo Login).", "error");
      router.push("/auth");
      return;
    }
    setSubmitting(true);
    try {
      const visibleCharacteristics = visibleText
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);

      const tempReportId = `found-${Date.now().toString(36)}`;
      const uploadedUrls = await Promise.all(
        imageUrls.map((url, idx) => uploadReportImage(url, user.id, tempReportId, idx).then((r) => r.url))
      );

      const res = await fetch("/api/reports/found", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          itemName,
          category,
          description,
          dateFound,
          timeFound,
          campusZone,
          location,
          imageUrls: uploadedUrls,
          visibleCharacteristics,
          additionalObservations: additionalObservations.trim() || undefined,
          privateVerificationDetails: privateDetails,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Submission failed");

      await refreshNotifications();
      toast(
        `Found report logged! AI matched ${data.matchesFound} lost report(s) and locked private verification details.`,
        "success"
      );
      router.push("/investigations");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to submit found report";
      setFormError(msg);
      toast(msg, "error");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2">
            <PlusCircle className="h-6 w-6 text-emerald-400" />
            Report Found Item
          </h1>
          <p className="text-sm text-zinc-400 mt-1">
            Private verification answers are encrypted/stripped from public APIs so only the true owner can claim it.
          </p>
        </div>
        {!user && (
          <Link href="/auth" className="text-xs font-medium text-orange-400 hover:underline">
            Sign in required →
          </Link>
        )}
      </div>

      <form onSubmit={handleSubmit} className="rounded-2xl border border-white/10 bg-[#0F1117] p-6 sm:p-8 space-y-5">
        {formError && (
          <div
            id="found-form-error"
            role="alert"
            className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-200"
          >
            {formError}
          </div>
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="itemName" className="block text-xs font-medium text-zinc-300 mb-1.5">
              Item Name *
            </label>
            <input
              id="itemName"
              required
              value={itemName}
              onChange={(e) => setItemName(e.target.value)}
              placeholder="e.g. Black Wireless Earbuds Case"
              className="w-full rounded-xl border border-white/10 bg-zinc-950 px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-600 focus:border-emerald-500 focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="category" className="block text-xs font-medium text-zinc-300 mb-1.5">
              Category *
            </label>
            <select
              id="category"
              value={category}
              onChange={(e) => setCategory(e.target.value as ItemCategory)}
              className="w-full rounded-xl border border-white/10 bg-zinc-950 px-3.5 py-2.5 text-sm text-white focus:border-emerald-500 focus:outline-none"
            >
              {ITEM_CATEGORIES.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label htmlFor="description" className="block text-xs font-medium text-zinc-300 mb-1.5">
            Public Description *
          </label>
          <textarea
            id="description"
            required
            rows={3}
            minLength={10}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Describe visible traits (color, brand, condition) without revealing secret contents..."
            className="w-full rounded-xl border border-white/10 bg-zinc-950 px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-600 focus:border-emerald-500 focus:outline-none"
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="dateFound" className="block text-xs font-medium text-zinc-300 mb-1.5">
              Date Found *
            </label>
            <input
              id="dateFound"
              type="date"
              required
              value={dateFound}
              onChange={(e) => setDateFound(e.target.value)}
              className="w-full rounded-xl border border-white/10 bg-zinc-950 px-3.5 py-2.5 text-sm text-white focus:border-emerald-500 focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="timeFound" className="block text-xs font-medium text-zinc-300 mb-1.5">
              Approximate Time *
            </label>
            <input
              id="timeFound"
              type="time"
              required
              value={timeFound}
              onChange={(e) => setTimeFound(e.target.value)}
              className="w-full rounded-xl border border-white/10 bg-zinc-950 px-3.5 py-2.5 text-sm text-white focus:border-emerald-500 focus:outline-none"
            />
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="campusZone" className="block text-xs font-medium text-zinc-300 mb-1.5">
              Campus Zone *
            </label>
            <select
              id="campusZone"
              value={campusZone}
              onChange={(e) => setCampusZone(e.target.value)}
              className="w-full rounded-xl border border-white/10 bg-zinc-950 px-3.5 py-2.5 text-sm text-white focus:border-emerald-500 focus:outline-none"
            >
              {CAMPUS_ZONES.map((z) => (
                <option key={z.id} value={z.id}>
                  {z.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="location" className="block text-xs font-medium text-zinc-300 mb-1.5">
              Specific Location Found *
            </label>
            <input
              id="location"
              required
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="e.g. Library Desk 24"
              className="w-full rounded-xl border border-white/10 bg-zinc-950 px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-600 focus:border-emerald-500 focus:outline-none"
            />
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="visibleText" className="block text-xs font-medium text-zinc-300 mb-1.5">
              Visible Characteristics (comma-separated)
            </label>
            <input
              id="visibleText"
              value={visibleText}
              onChange={(e) => setVisibleText(e.target.value)}
              placeholder="e.g. matte black, small scratch"
              className="w-full rounded-xl border border-white/10 bg-zinc-950 px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-600 focus:border-emerald-500 focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="observations" className="block text-xs font-medium text-zinc-300 mb-1.5">
              Additional Observations / Drop-off Desk
            </label>
            <input
              id="observations"
              value={additionalObservations}
              onChange={(e) => setAdditionalObservations(e.target.value)}
              placeholder="e.g. Turned in at Library Security Desk"
              className="w-full rounded-xl border border-white/10 bg-zinc-950 px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-600 focus:border-emerald-500 focus:outline-none"
            />
          </div>
        </div>

        {/* Private Verification Evidence */}
        <div className="rounded-xl border border-violet-500/30 bg-violet-500/5 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-semibold text-violet-300">
              <Lock className="h-4 w-4" />
              Private Verification Evidence (Hidden from Public &amp; Claimants)
            </div>
            {privateDetails.length < 3 && (
              <button
                type="button"
                onClick={() =>
                  setPrivateDetails((prev) => [...prev, { questionHint: "", expectedAnswer: "" }])
                }
                className="text-xs text-violet-300 hover:text-white"
              >
                + Add Question
              </button>
            )}
          </div>

          {privateDetails.map((detail, idx) => (
            <div key={idx} className="grid gap-3 sm:grid-cols-2">
              <input
                required
                value={detail.questionHint}
                onChange={(e) => {
                  const next = [...privateDetails];
                  next[idx] = { ...next[idx], questionHint: e.target.value };
                  setPrivateDetails(next);
                }}
                placeholder="Question prompt for claimant"
                className="rounded-lg border border-white/10 bg-zinc-950 px-3 py-2 text-xs text-white focus:border-violet-500 focus:outline-none"
              />
              <input
                required
                value={detail.expectedAnswer}
                onChange={(e) => {
                  const next = [...privateDetails];
                  next[idx] = { ...next[idx], expectedAnswer: e.target.value };
                  setPrivateDetails(next);
                }}
                placeholder="Expected secret answer (never exposed)"
                className="rounded-lg border border-white/10 bg-zinc-950 px-3 py-2 text-xs text-white focus:border-violet-500 focus:outline-none"
              />
            </div>
          ))}
        </div>

        {/* Image Upload */}
        <ImageUploadField
          label="Upload Found Item Photographs (up to 4, JPEG/PNG/WebP)"
          helperText="Click to attach photos"
          imageUrls={imageUrls}
          onChange={setImageUrls}
          onError={(msg) => toast(msg, "error")}
          accentClass="hover:border-emerald-500/50"
          altPrefix="Found item"
        />

        <button
          type="submit"
          disabled={submitting}
          className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-400 py-3 text-sm font-semibold text-zinc-950 hover:brightness-110 transition disabled:opacity-60"
        >
          {submitting ? "Running 7-Agent Investigation..." : "Submit Found Report & Match Candidates"}
          <ArrowRight className="h-4 w-4" />
        </button>
      </form>
    </div>
  );
}
