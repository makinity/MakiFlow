import { z } from "zod";

export const createProjectSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "Project title is required.")
    .max(120, "Project title must be 120 characters or fewer."),
  clientTag: z
    .string()
    .trim()
    .max(60, "Client tag must be 60 characters or fewer.")
    .optional()
    .nullable(),
});

export const updateProjectSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(1, "Project title cannot be empty.")
      .max(120, "Project title must be 120 characters or fewer.")
      .optional(),
    clientTag: z
      .string()
      .trim()
      .max(60, "Client tag must be 60 characters or fewer.")
      .optional()
      .nullable(),
    coverAssetId: z.string().uuid("Invalid cover asset ID.").optional().nullable(),
    status: z.enum(["active", "archived"]).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field must be provided for update.",
  });

export const listProjectsQuerySchema = z.object({
  search: z.string().trim().optional(),
  clientTag: z.string().trim().optional(),
  status: z.enum(["active", "archived", "all"]).default("active"),
  sort: z
    .enum(["last_activity_at", "created_at", "title"])
    .default("last_activity_at"),
  order: z.enum(["asc", "desc"]).default("desc"),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(60).default(24),
});
