import type { NextRequest } from "next/server";
import { z } from "zod";
import { createdResponse, errorResponse } from "@/lib/api-response";
import { requireAuth } from "@/lib/auth";
import { directUploadAssetService } from "@/services/storage.service";

const formMetaSchema = z.object({
  projectId: z.string().uuid("Valid projectId is required."),
  assetType: z.enum(["image", "video", "audio"]),
  sourceType: z.enum(["upload_ingredient", "upload_vo", "extracted_frame"]),
  durationSeconds: z
    .string()
    .optional()
    .transform((v) => (v ? Number(v) : null)),
  width: z
    .string()
    .optional()
    .transform((v) => (v ? Math.round(Number(v)) : null)),
  height: z
    .string()
    .optional()
    .transform((v) => (v ? Math.round(Number(v)) : null)),
});

export async function POST(request: NextRequest) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  try {
    const formData = await request.formData();
    const file = formData.get("file");

    if (!(file instanceof File) || file.size === 0) {
      return errorResponse("Valid non-empty file is required.", 400);
    }

    const parsed = formMetaSchema.safeParse({
      projectId: formData.get("projectId"),
      assetType: formData.get("assetType"),
      sourceType: formData.get("sourceType"),
      durationSeconds: formData.get("durationSeconds") || undefined,
      width: formData.get("width") || undefined,
      height: formData.get("height") || undefined,
    });

    if (!parsed.success) {
      return errorResponse("Invalid upload metadata.", 422);
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    const mimeType =
      file.type ||
      (parsed.data.assetType === "audio" ? "audio/mpeg" : "image/png");

    const asset = await directUploadAssetService(auth.ctx, {
      projectId: parsed.data.projectId,
      fileName: file.name,
      mimeType,
      buffer,
      assetType: parsed.data.assetType,
      sourceType: parsed.data.sourceType,
      durationSeconds: Number.isFinite(parsed.data.durationSeconds)
        ? parsed.data.durationSeconds
        : null,
      width: Number.isFinite(parsed.data.width) ? parsed.data.width : null,
      height: Number.isFinite(parsed.data.height) ? parsed.data.height : null,
    });

    return createdResponse(asset, "Asset uploaded successfully.");
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to upload asset.";
    return errorResponse(message, 400);
  }
}
