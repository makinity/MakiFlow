"use client";

import { Loader2, Upload } from "lucide-react";
import { useRef, useState } from "react";
import { extractMediaMetadata } from "@/hooks/useAudioMetadata";
import type { MediaAssetDTO } from "@/services/storage.service";
import type { AssetType } from "@/types/database";

interface UploadDropzoneProps {
  projectId: string;
  mode: "ingredient" | "vo";
  onUploaded: (asset: MediaAssetDTO) => void;
}

function resolveAssetType(file: File, mode: "ingredient" | "vo"): AssetType {
  if (mode === "vo" || file.type.startsWith("audio/")) return "audio";
  if (file.type.startsWith("video/")) return "video";
  return "image";
}

export function UploadDropzone({
  projectId,
  mode,
  onUploaded,
}: UploadDropzoneProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const accept =
    mode === "vo"
      ? "audio/mpeg,audio/mp3,audio/wav,audio/mp4,audio/aac,audio/ogg,.mp3,.wav,.m4a"
      : "image/png,image/jpeg,image/webp,video/mp4,video/webm";

  const handleFileSelected = async (file: File) => {
    setErrorMsg(null);
    setIsUploading(true);

    try {
      const assetType = resolveAssetType(file, mode);
      const sourceType =
        mode === "vo" || assetType === "audio"
          ? "upload_vo"
          : "upload_ingredient";
      const mimeType =
        file.type || (assetType === "audio" ? "audio/mpeg" : "image/png");

      const metadata = await extractMediaMetadata(file, assetType);

      const presignRes = await fetch("/api/assets/presign", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectId,
          fileName: file.name,
          mimeType,
          fileSizeBytes: file.size,
          assetType,
          sourceType,
        }),
      });

      const presignJson = (await presignRes.json()) as {
        success: boolean;
        message?: string;
        data?: {
          uploadUrl: string;
          r2Key: string;
          storagePrefix: "generations" | "pinned";
        };
      };

      if (!presignRes.ok || !presignJson.success || !presignJson.data) {
        throw new Error(presignJson.message || "Failed to request upload URL.");
      }

      const r2UploadRes = await fetch(presignJson.data.uploadUrl, {
        method: "PUT",
        headers: { "Content-Type": mimeType },
        body: file,
      });

      if (!r2UploadRes.ok) {
        throw new Error(`R2 upload failed (${r2UploadRes.status}).`);
      }

      const confirmRes = await fetch("/api/assets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectId,
          r2Key: presignJson.data.r2Key,
          storagePrefix: presignJson.data.storagePrefix,
          assetType,
          sourceType,
          fileName: file.name,
          mimeType,
          fileSizeBytes: file.size,
          durationSeconds: metadata.durationSeconds,
          width: metadata.width,
          height: metadata.height,
          isPinned: true,
        }),
      });

      const confirmJson = (await confirmRes.json()) as {
        success: boolean;
        message?: string;
        data?: MediaAssetDTO;
      };

      if (!confirmRes.ok || !confirmJson.success || !confirmJson.data) {
        throw new Error(confirmJson.message || "Failed to save asset metadata.");
      }

      onUploaded(confirmJson.data);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Upload failed.");
    } finally {
      setIsUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  return (
    <div className="space-y-2">
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) void handleFileSelected(file);
        }}
      />

      <button
        type="button"
        disabled={isUploading}
        onClick={() => inputRef.current?.click()}
        className="flex w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-border bg-surface-elevated/50 px-4 py-3 text-xs font-medium text-muted transition hover:border-foreground/40 hover:text-foreground disabled:opacity-50"
      >
        {isUploading ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" />
            Uploading to Cloudflare R2...
          </>
        ) : (
          <>
            <Upload className="h-4 w-4" />
            {mode === "vo"
              ? "Upload .mp3 / audio Voiceover"
              : "Upload Ingredient (Image or Clip)"}
          </>
        )}
      </button>

      {errorMsg && (
        <p className="rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-400">
          {errorMsg}
        </p>
      )}
    </div>
  );
}
