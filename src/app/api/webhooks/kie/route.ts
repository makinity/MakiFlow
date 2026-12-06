import crypto from "node:crypto";
import type { NextRequest } from "next/server";
import { errorResponse, okResponse } from "@/lib/api-response";
import { ingestKieTaskUpdateService } from "@/services/generation.service";

function verifyWebhookToken(request: NextRequest): boolean {
  const expected = process.env.KIE_WEBHOOK_SECRET;
  if (!expected) return true;

  const provided =
    request.nextUrl.searchParams.get("token") ||
    request.headers.get("x-webhook-secret") ||
    "";

  if (provided.length !== expected.length) return false;
  return crypto.timingSafeEqual(
    Buffer.from(provided, "utf8"),
    Buffer.from(expected, "utf8")
  );
}

export async function POST(request: NextRequest) {
  if (!verifyWebhookToken(request)) {
    return errorResponse("Invalid webhook token.", 401);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return errorResponse("Invalid JSON payload.", 400);
  }

  const record = (body && typeof body === "object" ? body : {}) as Record<
    string,
    unknown
  >;
  const data = (
    record.data && typeof record.data === "object" ? record.data : record
  ) as Record<string, unknown>;

  const kieTaskId =
    typeof data.taskId === "string"
      ? data.taskId
      : typeof data.recordId === "string"
        ? data.recordId
        : undefined;

  if (!kieTaskId) {
    return errorResponse("Missing taskId in webhook payload.", 400);
  }

  try {
    const updated = await ingestKieTaskUpdateService({
      kieTaskId,
      rawPayload: body,
    });

    if (!updated) {
      return errorResponse("Matching generation task not found.", 404);
    }

    return okResponse({ id: updated.id, status: updated.status }, "Webhook processed.");
  } catch (err) {
    console.error("POST /api/webhooks/kie error:", err);
    return errorResponse("Failed to process Kie.ai webhook.", 500);
  }
}
