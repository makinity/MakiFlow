import { errorResponse, okResponse } from "@/lib/api-response";
import { requireAuth } from "@/lib/auth";
import { listEnabledModelsRepo } from "@/repositories/model.repository";

export async function GET() {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  try {
    const models = await listEnabledModelsRepo();
    return okResponse(models, "AI models retrieved successfully.");
  } catch (err) {
    console.error("GET /api/models error:", err);
    return errorResponse("Failed to load AI models.", 500);
  }
}
