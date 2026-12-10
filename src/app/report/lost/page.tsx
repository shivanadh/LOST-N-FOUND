"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, ImagePlus, SearchCheck, Trash2 } from "lucide-react";
import { useAuth } from "@/components/AuthContext";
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
  const [submitting, setSubmitting] = useState(false);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (files.length + imageUrls.length > 4) {
      toast("Maximum 4 images allowed", "error");
      return;
    }
    for (const file of files) {
      if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
        toast(`${file.name}: Unsupported format. Use JPEG, PNG, or WebP.`, "error");
        continue;
      }
      if (file.size > 3.5 * 1024 * 1024) {
        toast(`${file.name}: Exceeds 3.5 MB limit.`, "error");
        continue;
      }
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === "string") {
          setImageUrls((prev) => [...prev, reader.result as string]);
        }
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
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
      toast(err instanceof Error ? err.message : "Failed to submit report", "error");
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
        <div>
          <label className="block text-xs font-medium text-zinc-300 mb-2">
            Upload Reference Photographs (up to 4, JPEG/PNG/WebP)
          </label>
          <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-white/15 bg-zinc-950/60 p-5 hover:border-orange-500/50 transition">
            <ImagePlus className="h-6 w-6 text-zinc-400 mb-1.5" />
            <span className="text-xs text-zinc-300">Click to select item photos for Gemini Vision analysis</span>
            <input type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={handleFileUpload} className="sr-only" />
          </label>

          {imageUrls.length > 0 && (
            <div className="mt-3 grid grid-cols-2 sm:grid-cols-4 gap-3">
              {imageUrls.map((url, idx) => (
                <div key={idx} className="relative rounded-xl overflow-hidden border border-white/10 bg-zinc-900">
                  <img src={url} alt={`Lost item preview ${idx + 1}`} className="h-24 w-full object-cover" />
                  <button
                    type="button"
                    onClick={() => setImageUrls((prev) => prev.filter((_, i) => i !== idx))}
                    aria-label={`Remove image ${idx + 1}`}
                    className="absolute right-1.5 top-1.5 rounded-md bg-black/70 p-1 text-zinc-200 hover:text-rose-400"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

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
