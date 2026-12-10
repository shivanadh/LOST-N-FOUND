"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, SearchCheck } from "lucide-react";
import { useAuth } from "@/components/AuthContext";
import { ImageUploadField } from "@/components/ImageUploadField";
import { CAMPUS_ZONES, ITEM_CATEGORIES } from "@/lib/constants";
import { uploadReportImage } from "@/lib/firebase/storage-upload";
import type { ItemCategory } from "@/types";

export default function ReportLostPage() {
  const router = useRouter();
  const { user, toast, refreshNotifications } = useAuth();

  const today = new Date().toISOString().slice(0, 10);
  const [itemName, setItemName] = useState("");
  const [category, setCategory] = useState<ItemCategory>("earbuds_headphones");
  const [description, setDescription] = useState("");
  const [dateLost, setDateLost] = useState(today);
  const [timeLost, setTimeLost] = useState("11:00");
  const [campusZone, setCampusZone] = useState(CAMPUS_ZONES[0].id);
  const [location, setLocation] = useState("");
  const [featuresText, setFeaturesText] = useState("");
  const [rewardInfo, setRewardInfo] = useState("");
  const [imageUrls, setImageUrls] = useState<string[]>([]);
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
      const distinguishingFeatures = featuresText
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);

      const tempReportId = `lost-${Date.now().toString(36)}`;
      const uploadedUrls = await Promise.all(
        imageUrls.map((url, idx) => uploadReportImage(url, user.id, tempReportId, idx).then((r) => r.url))
      );

      const res = await fetch("/api/reports/lost", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          itemName,
          category,
          description,
          dateLost,
          timeLost,
          campusZone,
          location,
          imageUrls: uploadedUrls,
          distinguishingFeatures,
          rewardInfo: rewardInfo.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Submission failed");

      await refreshNotifications();
      toast(
        `Lost report submitted! 7-Agent Orchestrator found ${data.matchesFound} candidate match(es).`,
        "success"
      );
      router.push("/investigations");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to submit report";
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
            <SearchCheck className="h-6 w-6 text-orange-400" />
            Report Lost Item
          </h1>
          <p className="text-sm text-zinc-400 mt-1">
            Submitting triggers the 7-Agent AI Investigation Pipeline immediately.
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
            id="lost-form-error"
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
              placeholder="e.g. Matte Black Wireless Earbuds"
              className="w-full rounded-xl border border-white/10 bg-zinc-950 px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-600 focus:border-orange-500 focus:outline-none"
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
              className="w-full rounded-xl border border-white/10 bg-zinc-950 px-3.5 py-2.5 text-sm text-white focus:border-orange-500 focus:outline-none"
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
            Detailed Description *
          </label>
          <textarea
            id="description"
            required
            rows={3}
            minLength={10}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Describe brand, color, case, scratches, stickers, or any identifying details..."
            className="w-full rounded-xl border border-white/10 bg-zinc-950 px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-600 focus:border-orange-500 focus:outline-none"
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="dateLost" className="block text-xs font-medium text-zinc-300 mb-1.5">
              Date Lost *
            </label>
            <input
              id="dateLost"
              type="date"
              required
              value={dateLost}
              onChange={(e) => setDateLost(e.target.value)}
              className="w-full rounded-xl border border-white/10 bg-zinc-950 px-3.5 py-2.5 text-sm text-white focus:border-orange-500 focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="timeLost" className="block text-xs font-medium text-zinc-300 mb-1.5">
              Approximate Time *
            </label>
            <input
              id="timeLost"
              type="time"
              required
              value={timeLost}
              onChange={(e) => setTimeLost(e.target.value)}
              className="w-full rounded-xl border border-white/10 bg-zinc-950 px-3.5 py-2.5 text-sm text-white focus:border-orange-500 focus:outline-none"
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
              className="w-full rounded-xl border border-white/10 bg-zinc-950 px-3.5 py-2.5 text-sm text-white focus:border-orange-500 focus:outline-none"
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
              Last Known Specific Location *
            </label>
            <input
              id="location"
              required
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="e.g. 2nd Floor Quiet Study Desk"
              className="w-full rounded-xl border border-white/10 bg-zinc-950 px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-600 focus:border-orange-500 focus:outline-none"
            />
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="features" className="block text-xs font-medium text-zinc-300 mb-1.5">
              Distinguishing Characteristics (comma-separated)
            </label>
            <input
              id="features"
              value={featuresText}
              onChange={(e) => setFeaturesText(e.target.value)}
              placeholder="e.g. matte black, scratch on lid, blue tip"
              className="w-full rounded-xl border border-white/10 bg-zinc-950 px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-600 focus:border-orange-500 focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="rewardInfo" className="block text-xs font-medium text-zinc-300 mb-1.5">
              Optional Reward / Thank-You Note
            </label>
            <input
              id="rewardInfo"
              value={rewardInfo}
              onChange={(e) => setRewardInfo(e.target.value)}
              placeholder="e.g. Coffee treat at Student Union"
              className="w-full rounded-xl border border-white/10 bg-zinc-950 px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-600 focus:border-orange-500 focus:outline-none"
            />
          </div>
        </div>

        {/* Image Upload */}
        <ImageUploadField
          label="Upload Reference Photographs (up to 4, JPEG/PNG/WebP)"
          helperText="Click to select item photos for Gemini Vision analysis"
          imageUrls={imageUrls}
          onChange={setImageUrls}
          onError={(msg) => toast(msg, "error")}
          accentClass="hover:border-orange-500/50"
          altPrefix="Lost item"
        />

        <button
          type="submit"
          disabled={submitting}
          className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-orange-500 to-amber-500 py-3 text-sm font-semibold text-zinc-950 hover:brightness-110 transition disabled:opacity-60"
        >
          {submitting ? "Running 7-Agent Investigation..." : "Submit Lost Report & Start AI Investigation"}
          <ArrowRight className="h-4 w-4" />
        </button>
      </form>
    </div>
  );
}
