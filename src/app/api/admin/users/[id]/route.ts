import type { NextRequest } from "next/server";
import { z } from "zod";
import {
  errorResponse,
  okResponse,
  validationErrorResponse,
} from "@/lib/api-response";
import { requireAdmin } from "@/lib/auth";
import { updateUserSchema } from "@/lib/validators/admin.validator";
import {
  deleteAdminUserService,
  updateAdminUserService,
} from "@/services/admin.service";

const uuidParamSchema = z.string().uuid("Invalid user ID.");

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  if (!uuidParamSchema.safeParse(id).success) {
    return errorResponse("Invalid user ID.", 400);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return errorResponse("Invalid JSON body.", 400);
  }

  const parsed = updateUserSchema.safeParse(body);
  if (!parsed.success) {
    return validationErrorResponse(parsed.error);
  }

  try {
    const updated = await updateAdminUserService(
      id,
      auth.ctx.userId,
      parsed.data
    );
    if (!updated) {
      return errorResponse("User not found.", 404);
    }
    return okResponse(updated, "User updated successfully.");
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to update user.";
    return errorResponse(message, 400);
  }
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  if (!uuidParamSchema.safeParse(id).success) {
    return errorResponse("Invalid user ID.", 400);
  }

  try {
    await deleteAdminUserService(id, auth.ctx.userId);
    return okResponse({ id }, "User removed successfully.");
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to remove user.";
    return errorResponse(message, 400);
  }
}
