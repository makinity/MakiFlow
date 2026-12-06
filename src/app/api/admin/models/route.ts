import type { NextRequest } from "next/server";
import {
  createdResponse,
  errorResponse,
  okResponse,
  validationErrorResponse,
} from "@/lib/api-response";
import { requireAdmin } from "@/lib/auth";
import { createAiModelSchema } from "@/lib/validators/admin.validator";
import {
  createAdminModelService,
  listAdminModelsService,
} from "@/services/admin.service";

export async function GET() {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  try {
    const models = await listAdminModelsService();
    return okResponse(models, "AI models retrieved successfully.");
  } catch (err) {
    console.error("GET /api/admin/models error:", err);
    return errorResponse("Failed to load AI models.", 500);
  }
}

export async function POST(request: NextRequest) {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return errorResponse("Invalid JSON body.", 400);
  }

  const parsed = createAiModelSchema.safeParse(body);
  if (!parsed.success) {
    return validationErrorResponse(parsed.error);
  }

  try {
    const created = await createAdminModelService(parsed.data);
    return createdResponse(created, "AI model added successfully.");
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to add AI model.";
    return errorResponse(message, 400);
  }
}
