import { errorResponse, okResponse } from "@/lib/api-response";
import { requireAdmin } from "@/lib/auth";
import { getAdminUsageDashboardService } from "@/services/admin.service";

export async function GET() {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  try {
    const dashboard = await getAdminUsageDashboardService();
    return okResponse(dashboard, "Usage data retrieved successfully.");
  } catch (err) {
    console.error("GET /api/admin/usage error:", err);
    return errorResponse("Failed to load usage dashboard.", 500);
  }
}
