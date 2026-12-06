import type { NextRequest } from "next/server";
import {
  createdResponse,
  errorResponse,
  okResponse,
  validationErrorResponse,
} from "@/lib/api-response";
import { requireAuth } from "@/lib/auth";
import {
  createProjectSchema,
  listProjectsQuerySchema,
} from "@/lib/validators/project.validator";
import {
  createProjectService,
  listProjectsService,
} from "@/services/project.service";

export async function GET(request: NextRequest) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const rawQuery = Object.fromEntries(request.nextUrl.searchParams.entries());
  const parsed = listProjectsQuerySchema.safeParse(rawQuery);
  if (!parsed.success) {
    return validationErrorResponse(parsed.error);
  }

  try {
    const result = await listProjectsService(parsed.data);
    return okResponse(
      result.items,
      "Projects retrieved successfully.",
      result.pagination
    );
  } catch (err) {
    console.error("GET /api/projects error:", err);
    return errorResponse("Failed to load projects.", 500);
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

  const parsed = createProjectSchema.safeParse(body);
  if (!parsed.success) {
    return validationErrorResponse(parsed.error);
  }

  try {
    const project = await createProjectService(auth.ctx, parsed.data);
    return createdResponse(project, "Project created successfully.");
  } catch (err) {
    console.error("POST /api/projects error:", err);
    return errorResponse("Failed to create project.", 500);
  }
}
