import type { NextRequest } from "next/server";
import {
  createdResponse,
  errorResponse,
  okResponse,
  validationErrorResponse,
} from "@/lib/api-response";
import { requireAdmin } from "@/lib/auth";
import { inviteUserSchema } from "@/lib/validators/admin.validator";
import {
  inviteUserService,
  listAdminUsersService,
} from "@/services/admin.service";

export async function GET() {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  try {
    const users = await listAdminUsersService();
    return okResponse(users, "Users retrieved successfully.");
  } catch (err) {
    console.error("GET /api/admin/users error:", err);
    return errorResponse("Failed to load users.", 500);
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

  const parsed = inviteUserSchema.safeParse(body);
  if (!parsed.success) {
    return validationErrorResponse(parsed.error);
  }

  try {
    const result = await inviteUserService({
      ...parsed.data,
      origin: request.nextUrl.origin,
    });
    const message =
      parsed.data.mode === "password"
        ? "Account created immediately."
        : parsed.data.mode === "link"
          ? "Invite link generated."
          : "Invitation email sent successfully.";
    return createdResponse(result, message);
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to invite user.";
    return errorResponse(message, 400);
  }
}
