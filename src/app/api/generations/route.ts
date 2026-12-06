import type { NextRequest } from "next/server";
import {
  createdResponse,
  errorResponse,
  okResponse,
  validationErrorResponse,
} from "@/lib/api-response";
import { requireAuth } from "@/lib/auth";
import {
  createGenerationSchema,
  listGenerationsQuerySchema,
} from "@/lib/validators/generation.validator";
import {
  createGenerationBatchService,
  listGenerationsService,
} from "@/services/generation.service";

export async function GET(request: NextRequest) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const rawQuery = Object.fromEntries(request.nextUrl.searchParams.entries());
  const parsed = listGenerationsQuerySchema.safeParse(rawQuery);
  if (!parsed.success) {
    return validationErrorResponse(parsed.error);
  }

  try {
    const result = await listGenerationsService(parsed.data);
    return okResponse(
      result.items,
      "Generations retrieved successfully.",
      result.pagination
    );
  } catch (err) {
    console.error("GET /api/generations error:", err);
    return errorResponse("Failed to load project generations.", 500);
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

  const parsed = createGenerationSchema.safeParse(body);
  if (!parsed.success) {
    return validationErrorResponse(parsed.error);
  }

  try {
    const created = await createGenerationBatchService(auth.ctx, parsed.data);
    return createdResponse(created, "Generation job(s) queued.");
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to submit generation.";
    return errorResponse(message, 400);
  }
}
