"use client";

export interface ExtractedFileMetadata {
  durationSeconds: number | null;
  width: number | null;
  height: number | null;
}

export async function extractMediaMetadata(
  file: File,
  assetType: "image" | "video" | "audio"
): Promise<ExtractedFileMetadata> {
  const objectUrl = URL.createObjectURL(file);

  try {
    if (assetType === "image") {
      return await new Promise<ExtractedFileMetadata>((resolve) => {
        const img = new Image();
        img.onload = () =>
          resolve({
            durationSeconds: null,
            width: img.naturalWidth || null,
            height: img.naturalHeight || null,
          });
        img.onerror = () =>
          resolve({ durationSeconds: null, width: null, height: null });
        img.src = objectUrl;
      });
    }

    if (assetType === "audio") {
      return await new Promise<ExtractedFileMetadata>((resolve) => {
        const audio = document.createElement("audio");
        audio.preload = "metadata";
        audio.onloadedmetadata = () =>
          resolve({
            durationSeconds: Number.isFinite(audio.duration)
              ? Number(audio.duration.toFixed(2))
              : null,
            width: null,
            height: null,
          });
        audio.onerror = () =>
          resolve({ durationSeconds: null, width: null, height: null });
        audio.src = objectUrl;
      });
    }

    return await new Promise<ExtractedFileMetadata>((resolve) => {
      const video = document.createElement("video");
      video.preload = "metadata";
      video.onloadedmetadata = () =>
        resolve({
          durationSeconds: Number.isFinite(video.duration)
            ? Number(video.duration.toFixed(2))
            : null,
          width: video.videoWidth || null,
          height: video.videoHeight || null,
        });
      video.onerror = () =>
        resolve({ durationSeconds: null, width: null, height: null });
      video.src = objectUrl;
    });
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
