import type { NextRequest } from "next/server";
import { z } from "zod";
import {
  createdResponse,
  errorResponse,
  okResponse,
  validationErrorResponse,
} from "@/lib/api-response";
import { requireAuth } from "@/lib/auth";
import { confirmAssetSchema } from "@/lib/validators/asset.validator";
import {
  confirmAssetUploadService,
  listProjectAssetsService,
} from "@/services/storage.service";
import type { AssetType, SourceType } from "@/types/database";

const listAssetsQuerySchema = z.object({
  projectId: z.string().uuid("Valid projectId is required."),
  sourceType: z
    .enum([
      "upload_ingredient",
      "upload_vo",
      "extracted_frame",
      "ai_generated",
    ])
    .optional(),
  assetType: z.enum(["image", "video", "audio"]).optional(),
});

export async function GET(request: NextRequest) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const rawQuery = Object.fromEntries(request.nextUrl.searchParams.entries());
  const parsed = listAssetsQuerySchema.safeParse(rawQuery);
  if (!parsed.success) {
    return validationErrorResponse(parsed.error);
  }

  try {
    const assets = await listProjectAssetsService({
      projectId: parsed.data.projectId,
      sourceTypes: parsed.data.sourceType
        ? ([parsed.data.sourceType] as SourceType[])
        : undefined,
      assetTypes: parsed.data.assetType
        ? ([parsed.data.assetType] as AssetType[])
        : undefined,
    });
    return okResponse(assets, "Project assets retrieved successfully.");
  } catch (err) {
    console.error("GET /api/assets error:", err);
    return errorResponse("Failed to load project assets.", 500);
  }
}

export async function POST(request: NextRequest) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return errorResponse("Invalid JSON body.", 400);
  }

  const parsed = confirmAssetSchema.safeParse(body);
  if (!parsed.success) {
    return validationErrorResponse(parsed.error);
  }

  try {
    const asset = await confirmAssetUploadService(auth.ctx, parsed.data);
    return createdResponse(asset, "Asset saved successfully.");
  } catch (err) {
    console.error("POST /api/assets error:", err);
    const message =
      err instanceof Error ? err.message : "Failed to save asset metadata.";
    return errorResponse(message, 400);
  }
}
