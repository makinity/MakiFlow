import type { NextRequest } from "next/server";
import { z } from "zod";
import {
  errorResponse,
  okResponse,
  validationErrorResponse,
} from "@/lib/api-response";
import { requireAuth } from "@/lib/auth";
import { pinAssetSchema } from "@/lib/validators/asset.validator";
import { togglePinAssetService } from "@/services/storage.service";

const uuidParamSchema = z.string().uuid("Invalid asset ID.");

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  if (!uuidParamSchema.safeParse(id).success) {
    return errorResponse("Invalid asset ID.", 400);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return errorResponse("Invalid JSON body.", 400);
  }

  const parsed = pinAssetSchema.safeParse(body);
  if (!parsed.success) {
    return validationErrorResponse(parsed.error);
  }

  try {
    const updated = await togglePinAssetService(id, parsed.data.isPinned);
    if (!updated) {
      return errorResponse("Asset not found.", 404);
    }
    return okResponse(
      updated,
      parsed.data.isPinned
        ? "Asset pinned to permanent storage."
        : "Asset moved to 60-day retention."
    );
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to update pin status.";
    return errorResponse(message, 400);
  }
}
