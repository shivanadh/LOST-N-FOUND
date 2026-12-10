"use client";

import React from "react";
import { ImagePlus, Trash2 } from "lucide-react";

interface ImageUploadFieldProps {
  label: string;
  helperText: string;
  imageUrls: string[];
  onChange: React.Dispatch<React.SetStateAction<string[]>>;
  onError: (msg: string) => void;
  accentClass?: string;
  altPrefix?: string;
}

export function ImageUploadField({
  label,
  helperText,
  imageUrls,
  onChange,
  onError,
  accentClass = "hover:border-orange-500/50",
  altPrefix = "Uploaded item",
}: ImageUploadFieldProps) {
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (files.length + imageUrls.length > 4) {
      onError("Maximum 4 images allowed");
      return;
    }
    for (const file of files) {
      if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
        onError(`${file.name}: Unsupported format. Use JPEG, PNG, or WebP.`);
        continue;
      }
      if (file.size > 3.5 * 1024 * 1024) {
        onError(`${file.name}: Exceeds 3.5 MB limit.`);
        continue;
      }
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === "string") {
          onChange((prev) => [...prev, reader.result as string]);
        }
      };
      reader.readAsDataURL(file);
    }
  };

  return (
    <div>
      <label className="block text-xs font-medium text-zinc-300 mb-2">{label}</label>
      <label
        className={`flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-white/15 bg-zinc-950/60 p-5 transition ${accentClass}`}
      >
        <ImagePlus className="h-6 w-6 text-zinc-400 mb-1.5" />
        <span className="text-xs text-zinc-300">{helperText}</span>
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          multiple
          onChange={handleFileUpload}
          className="sr-only"
        />
      </label>

      {imageUrls.length > 0 && (
        <div className="mt-3 grid grid-cols-2 sm:grid-cols-4 gap-3">
          {imageUrls.map((url, idx) => (
            <div key={idx} className="relative rounded-xl overflow-hidden border border-white/10 bg-zinc-900">
              <img src={url} alt={`${altPrefix} preview ${idx + 1}`} className="h-24 w-full object-cover" />
              <button
                type="button"
                onClick={() => onChange((prev) => prev.filter((_, i) => i !== idx))}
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
  );
}
