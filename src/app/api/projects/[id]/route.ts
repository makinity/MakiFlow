import type { NextRequest } from "next/server";
import { z } from "zod";
import {
  errorResponse,
  okResponse,
  validationErrorResponse,
} from "@/lib/api-response";
import { requireAuth } from "@/lib/auth";
import { updateProjectSchema } from "@/lib/validators/project.validator";
import {
  deleteProjectService,
  getProjectService,
  updateProjectService,
} from "@/services/project.service";

const uuidParamSchema = z.string().uuid("Invalid project ID.");

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  if (!uuidParamSchema.safeParse(id).success) {
    return errorResponse("Invalid project ID.", 400);
  }

  try {
    const project = await getProjectService(id);
    if (!project) {
      return errorResponse("Project not found.", 404);
    }
    return okResponse(project, "Project retrieved successfully.");
  } catch (err) {
    console.error("GET /api/projects/[id] error:", err);
    return errorResponse("Failed to retrieve project.", 500);
  }
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  if (!uuidParamSchema.safeParse(id).success) {
    return errorResponse("Invalid project ID.", 400);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return errorResponse("Invalid JSON body.", 400);
  }

  const parsed = updateProjectSchema.safeParse(body);
  if (!parsed.success) {
    return validationErrorResponse(parsed.error);
  }

  try {
    const updated = await updateProjectService(id, parsed.data);
    if (!updated) {
      return errorResponse("Project not found.", 404);
    }
    return okResponse(updated, "Project updated successfully.");
  } catch (err) {
    console.error("PATCH /api/projects/[id] error:", err);
    return errorResponse("Failed to update project.", 500);
  }
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  if (!uuidParamSchema.safeParse(id).success) {
    return errorResponse("Invalid project ID.", 400);
  }

  try {
    const result = await deleteProjectService(auth.ctx, id);
    if (!result.ok) {
      if (result.reason === "not_found") {
        return errorResponse("Project not found.", 404);
      }
      return errorResponse(
        "Forbidden. Only the project creator or an admin can delete this project.",
        403
      );
    }
    return okResponse({ id }, "Project deleted successfully.");
  } catch (err) {
    console.error("DELETE /api/projects/[id] error:", err);
    return errorResponse("Failed to delete project.", 500);
  }
}
