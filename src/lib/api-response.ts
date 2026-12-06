import { NextResponse } from "next/server";
import type { ZodError } from "zod";
import type { ApiErrorResponse, ApiSuccessResponse, PaginationMeta } from "@/types/api";

export function okResponse<T>(
  data: T,
  message = "Operation completed successfully.",
  pagination?: PaginationMeta
): NextResponse<ApiSuccessResponse<T>> {
  const body: ApiSuccessResponse<T> = {
    success: true,
    message,
    data,
    ...(pagination ? { pagination } : {}),
  };
  return NextResponse.json(body, { status: 200 });
}

export function createdResponse<T>(
  data: T,
  message = "Resource created successfully."
): NextResponse<ApiSuccessResponse<T>> {
  return NextResponse.json(
    {
      success: true,
      message,
      data,
    },
    { status: 201 }
  );
}

export function errorResponse(
  message: string,
  status = 400,
  errors?: Record<string, string[]>
): NextResponse<ApiErrorResponse> {
  return NextResponse.json(
    {
      success: false,
      message,
      ...(errors ? { errors } : {}),
    },
    { status }
  );
}

export function validationErrorResponse(
  zodError: ZodError,
  message = "Validation failed."
): NextResponse<ApiErrorResponse> {
  const fieldErrors: Record<string, string[]> = {};
  for (const issue of zodError.issues) {
    const key = issue.path.length > 0 ? issue.path.join(".") : "_root";
    if (!fieldErrors[key]) {
      fieldErrors[key] = [];
    }
    fieldErrors[key].push(issue.message);
  }
  return errorResponse(message, 422, fieldErrors);
}
