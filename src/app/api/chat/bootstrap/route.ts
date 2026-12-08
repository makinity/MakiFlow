import { errorResponse, okResponse } from "@/lib/api-response";
import { requireAuth } from "@/lib/auth";
import { bootstrapTeamChatService } from "@/services/chat.service";

export async function GET() {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  try {
    const data = await bootstrapTeamChatService(auth.ctx);
    return okResponse(data);
  } catch (err) {
    console.error("GET /api/chat/bootstrap error:", err);
    return errorResponse(
      err instanceof Error ? err.message : "Failed to load team chat.",
      500
    );
  }
}
