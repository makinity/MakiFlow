import { z } from "zod";

export const inviteUserSchema = z
  .object({
    email: z.string().trim().email("Valid email address is required."),
    fullName: z.string().trim().max(120).optional(),
    role: z.enum(["admin", "editor"]).default("editor"),
    mode: z.enum(["invite", "link", "password"]).default("invite"),
    password: z.string().min(8, "Password must be at least 8 characters.").optional(),
  })
  .refine((data) => data.mode !== "password" || Boolean(data.password), {
    message: "Password is required when creating an account directly.",
    path: ["password"],
  });

export const updateUserSchema = z
  .object({
    role: z.enum(["admin", "editor"]).optional(),
    isActive: z.boolean().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field must be provided.",
  });

export const createAiModelSchema = z.object({
  slug: z
    .string()
    .trim()
    .min(2)
    .max(80)
    .regex(/^[a-z0-9-]+$/, "Slug must use lowercase letters, numbers, and hyphens."),
  displayName: z.string().trim().min(2).max(120),
  provider: z.string().trim().min(1).max(80),
  category: z.enum(["image", "video", "lip_sync"]),
  kieModelId: z.string().trim().min(2).max(160),
  supportsStartFrame: z.boolean().default(false),
  supportsEndFrame: z.boolean().default(false),
  supportsIngredients: z.boolean().default(false),
  supportsAudioVo: z.boolean().default(false),
  maxAudioSeconds: z.number().int().positive().max(600).nullable().optional(),
  allowedAspectRatios: z.array(z.string().trim().min(1)).default(["16:9", "9:16", "1:1"]),
  allowedDurations: z.array(z.number().positive()).default([]),
  allowedResolutions: z.array(z.string().trim().min(1)).default([]),
  defaultResolution: z.string().trim().optional(),
  supportsSound: z.boolean().default(false),
  maxBatchSize: z.number().int().min(1).max(4).default(1),
  audioRequired: z.boolean().default(false),
  requiresSourceVideo: z.boolean().default(false),
  isEnabled: z.boolean().default(true),
  sortOrder: z.number().int().default(100),
});

export const updateAiModelSchema = z
  .object({
    displayName: z.string().trim().min(2).max(120).optional(),
    provider: z.string().trim().min(1).max(80).optional(),
    kieModelId: z.string().trim().min(2).max(160).optional(),
    supportsStartFrame: z.boolean().optional(),
    supportsEndFrame: z.boolean().optional(),
    supportsIngredients: z.boolean().optional(),
    supportsAudioVo: z.boolean().optional(),
    maxAudioSeconds: z.number().int().positive().max(600).nullable().optional(),
    allowedAspectRatios: z.array(z.string().trim().min(1)).optional(),
    allowedDurations: z.array(z.number().positive()).optional(),
    defaultParams: z.record(z.string(), z.unknown()).optional(),
    isEnabled: z.boolean().optional(),
    sortOrder: z.number().int().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field must be provided.",
  });
