"use client";

import { useState } from "react";
import type { MediaAssetDTO } from "@/services/storage.service";

export function useFrameExtractor() {
  const [extractingId, setExtractingId] = useState<string | null>(null);

  const extractAndUploadLastFrame = async (params: {
    generationId: string;
    projectId: string;
    videoUrl: string;
    baseName: string;
  }): Promise<MediaAssetDTO> => {
    setExtractingId(params.generationId);
    try {
      const blob = await new Promise<{
        blob: Blob;
        width: number;
        height: number;
      }>((resolve, reject) => {
        const video = document.createElement("video");
        video.crossOrigin = "anonymous";
        video.muted = true;
        video.playsInline = true;
        video.preload = "auto";

        video.onloadedmetadata = () => {
          const targetTime = Math.max(0, (video.duration || 0.1) - 0.05);
          video.currentTime = targetTime;
        };

        video.onseeked = () => {
          try {
            const width = video.videoWidth || 1280;
            const height = video.videoHeight || 720;
            const canvas = document.createElement("canvas");
            canvas.width = width;
            canvas.height = height;
            const ctx = canvas.getContext("2d");
            if (!ctx) {
              reject(new Error("Canvas context unavailable."));
              return;
            }
            ctx.drawImage(video, 0, 0, width, height);
            canvas.toBlob(
              (resultBlob) => {
                if (!resultBlob) {
                  reject(new Error("Failed to encode extracted video frame."));
                  return;
                }
                resolve({ blob: resultBlob, width, height });
              },
              "image/png",
              0.95
            );
          } catch (err) {
            reject(
              err instanceof Error
                ? err
                : new Error("Failed to draw video frame.")
            );
          }
        };

        video.onerror = () =>
          reject(
            new Error(
              "Could not read video frames. Verify R2 bucket CORS allows GET from this origin."
            )
          );

        video.src = params.videoUrl;
      });

      const fileName = `${params.baseName}-last-frame.png`;

      const presignRes = await fetch("/api/assets/presign", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectId: params.projectId,
          fileName,
          mimeType: "image/png",
          fileSizeBytes: blob.blob.size,
          assetType: "image",
          sourceType: "extracted_frame",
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
        throw new Error(presignJson.message || "Failed to presign frame upload.");
      }

      const r2Res = await fetch(presignJson.data.uploadUrl, {
        method: "PUT",
        headers: { "Content-Type": "image/png" },
        body: blob.blob,
      });

      if (!r2Res.ok) {
        throw new Error(`Failed to upload extracted frame (${r2Res.status}).`);
      }

      const confirmRes = await fetch("/api/assets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectId: params.projectId,
          r2Key: presignJson.data.r2Key,
          storagePrefix: presignJson.data.storagePrefix,
          assetType: "image",
          sourceType: "extracted_frame",
          fileName,
          mimeType: "image/png",
          fileSizeBytes: blob.blob.size,
          width: blob.width,
          height: blob.height,
          isPinned: false,
        }),
      });

      const confirmJson = (await confirmRes.json()) as {
        success: boolean;
        message?: string;
        data?: MediaAssetDTO;
      };

      if (!confirmRes.ok || !confirmJson.success || !confirmJson.data) {
        throw new Error(
          confirmJson.message || "Failed to save extracted frame."
        );
      }

      return confirmJson.data;
    } finally {
      setExtractingId(null);
    }
  };

  return { extractingId, extractAndUploadLastFrame };
}
