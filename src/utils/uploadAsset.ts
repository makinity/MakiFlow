"use client";

import { extractMediaMetadata } from "@/hooks/useAudioMetadata";
import type { MediaAssetDTO } from "@/services/storage.service";
import type { AssetType } from "@/types/database";

const SERVER_FALLBACK_MAX_BYTES = 4 * 1024 * 1024; // 4 MB serverless safe limit

export function inferAssetTypeFromFile(
  file: File,
  preferredMode?: "ingredient" | "vo"
): AssetType {
  if (preferredMode === "vo" || file.type.startsWith("audio/")) {
    return "audio";
  }
  const lower = file.name.toLowerCase();
  if (
    lower.endsWith(".mp3") ||
    lower.endsWith(".wav") ||
    lower.endsWith(".m4a") ||
    lower.endsWith(".aac") ||
    lower.endsWith(".ogg")
  ) {
    return "audio";
  }
  if (
    file.type.startsWith("video/") ||
    lower.endsWith(".mp4") ||
    lower.endsWith(".webm") ||
    lower.endsWith(".mov")
  ) {
    return "video";
  }
  return "image";
}

function inferMimeType(file: File, assetType: AssetType): string {
  if (file.type) return file.type;
  const lower = file.name.toLowerCase();
  if (assetType === "audio") {
    if (lower.endsWith(".wav")) return "audio/wav";
    if (lower.endsWith(".m4a")) return "audio/mp4";
    if (lower.endsWith(".ogg")) return "audio/ogg";
    return "audio/mpeg";
  }
  if (assetType === "video") {
    if (lower.endsWith(".webm")) return "video/webm";
    if (lower.endsWith(".mov")) return "video/quicktime";
    return "video/mp4";
  }
  if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) return "image/jpeg";
  if (lower.endsWith(".webp")) return "image/webp";
  return "image/png";
}

export async function uploadProjectAssetFile(params: {
  file: File;
  projectId: string;
  preferredMode?: "ingredient" | "vo";
}): Promise<MediaAssetDTO> {
  const { file, projectId, preferredMode } = params;
  const assetType = inferAssetTypeFromFile(file, preferredMode);
  const sourceType =
    preferredMode === "vo" || assetType === "audio"
      ? "upload_vo"
      : "upload_ingredient";
  const mimeType = inferMimeType(file, assetType);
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

  let directUploaded = false;
  try {
    const r2UploadRes = await fetch(presignJson.data.uploadUrl, {
      method: "PUT",
      headers: { "Content-Type": mimeType },
      body: file,
    });

    if (!r2UploadRes.ok) {
      throw new Error(`R2 upload failed (${r2UploadRes.status}).`);
    }
    directUploaded = true;
  } catch (err) {
    // Fallback through same-origin Next.js API when direct R2 PUT is blocked (e.g. R2 CORS missing live domain)
    if (file.size <= SERVER_FALLBACK_MAX_BYTES) {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("projectId", projectId);
      formData.append("assetType", assetType);
      formData.append("sourceType", sourceType);
      if (metadata.durationSeconds !== null) {
        formData.append("durationSeconds", String(metadata.durationSeconds));
      }
      if (metadata.width !== null) {
        formData.append("width", String(metadata.width));
      }
      if (metadata.height !== null) {
        formData.append("height", String(metadata.height));
      }

      const fallbackRes = await fetch("/api/assets/upload", {
        method: "POST",
        body: formData,
      });
      const fallbackJson = (await fallbackRes.json()) as {
        success: boolean;
        message?: string;
        data?: MediaAssetDTO;
      };
      if (!fallbackRes.ok || !fallbackJson.success || !fallbackJson.data) {
        throw new Error(
          fallbackJson.message || "Server fallback upload failed."
        );
      }
      return fallbackJson.data;
    }

    const msg = err instanceof Error ? err.message : "Upload failed.";
    if (msg.toLowerCase().includes("failed to fetch")) {
      throw new Error(
        `Direct R2 upload was blocked (likely Cloudflare R2 CORS). Add ${window.location.origin} to AllowedOrigins in your R2 bucket CORS settings.`
      );
    }
    throw err;
  }

  if (!directUploaded) {
    throw new Error("Upload did not complete.");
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

  return confirmJson.data;
}
