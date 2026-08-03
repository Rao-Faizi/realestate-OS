"use client";

import { useRef, useState } from "react";
import { ImagePlus, X } from "lucide-react";
import { validatePropertyImageFile } from "@/lib/property-images";

interface PropertyImageUploadProps {
  previewUrl: string | null;
  disabled?: boolean;
  onSelectFile: (file: File) => void;
  onRemove: () => void;
}

export function PropertyImageUpload({
  previewUrl,
  disabled = false,
  onSelectFile,
  onRemove,
}: PropertyImageUploadProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);

  function handleFiles(files: FileList | null) {
    const picked = files?.[0];
    if (!picked) return;
    const validationError = validatePropertyImageFile(picked);
    if (validationError) {
      setError(validationError);
      return;
    }
    setError(null);
    onSelectFile(picked);
  }

  return (
    <div className="space-y-2">
      <span className="block text-xs font-medium text-slate-400">Property image</span>

      {previewUrl ? (
        <div className="relative overflow-hidden rounded-lg border border-slate-800">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={previewUrl} alt="Property preview" className="h-36 w-full object-cover" />
          {!disabled && (
            <button
              type="button"
              onClick={onRemove}
              className="absolute right-2 top-2 rounded-full bg-slate-950/80 p-1.5 text-slate-300 transition hover:bg-slate-900 hover:text-white"
              aria-label="Remove image"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      ) : (
        <div
          role="button"
          tabIndex={disabled ? -1 : 0}
          onKeyDown={(e) => {
            if (disabled) return;
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              inputRef.current?.click();
            }
          }}
          onDragOver={(e) => {
            e.preventDefault();
            if (!disabled) setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragOver(false);
            if (!disabled) handleFiles(e.dataTransfer.files);
          }}
          onClick={() => !disabled && inputRef.current?.click()}
          className={`flex cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed px-4 py-8 transition ${
            dragOver
              ? "border-indigo-500/60 bg-indigo-950/20"
              : "border-slate-700 bg-slate-900/40 hover:border-slate-600 hover:bg-slate-900/60"
          } ${disabled ? "pointer-events-none opacity-50" : ""}`}
        >
          <ImagePlus className="h-8 w-8 text-slate-500" aria-hidden />
          <p className="mt-2 text-sm font-medium text-slate-300">Click or drag image to upload</p>
          <p className="mt-1 text-xs text-slate-500">JPEG, PNG, or WebP · max 5 MB</p>
        </div>
      )}

      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif"
        className="sr-only"
        disabled={disabled}
        onChange={(e) => {
          handleFiles(e.target.files);
          e.target.value = "";
        }}
      />

      {error && <p className="text-xs text-red-400">{error}</p>}

      {previewUrl && !disabled && (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className="text-xs font-medium text-indigo-400 hover:text-indigo-300"
        >
          Replace image
        </button>
      )}
    </div>
  );
}
