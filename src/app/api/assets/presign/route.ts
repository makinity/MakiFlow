import type { NextRequest } from "next/server";
import {
  errorResponse,
  okResponse,
  validationErrorResponse,
} from "@/lib/api-response";
import { requireAuth } from "@/lib/auth";
import { presignAssetSchema } from "@/lib/validators/asset.validator";
import { createPresignedAssetUploadService } from "@/services/storage.service";

export async function POST(request: NextRequest) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return errorResponse("Invalid JSON body.", 400);
  }

  const parsed = presignAssetSchema.safeParse(body);
  if (!parsed.success) {
    return validationErrorResponse(parsed.error);
  }

  try {
    const result = await createPresignedAssetUploadService(parsed.data);
    return okResponse(result, "Presigned R2 upload URL generated.");
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to generate upload URL.";
    const status = message.includes("not found") ? 404 : 400;
    return errorResponse(message, status);
  }
}
