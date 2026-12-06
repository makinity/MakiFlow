import { z } from "zod";

export const createGenerationSchema = z.object({
  projectId: z.string().uuid("Valid projectId is required."),
  modelId: z.string().uuid("Valid modelId is required."),
  mode: z.enum([
    "create_image",
    "frames_to_video",
    "ingredients",
    "voiceover_sync",
  ]),
  prompt: z.string().trim().max(4000, "Prompt is too long.").default(""),
  aspectRatio: z.string().trim().min(1).max(20).optional(),
  duration: z.number().positive().max(300).optional(),
  resolution: z.string().trim().max(20).optional(),
  batchSize: z.number().int().min(1).max(4).default(1),
  soundEnabled: z.boolean().optional(),
  startFrameAssetId: z.string().uuid().optional().nullable(),
  endFrameAssetId: z.string().uuid().optional().nullable(),
  sourceVideoAssetId: z.string().uuid().optional().nullable(),
  audioAssetId: z.string().uuid().optional().nullable(),
  ingredientAssetIds: z.array(z.string().uuid()).max(6).default([]),
});

export const listGenerationsQuerySchema = z.object({
  projectId: z.string().uuid("Valid projectId is required."),
  filter: z
    .enum(["all", "image", "video", "pinned", "expired", "trash"])
    .default("all"),
  includeTrashed: z
    .enum(["true", "false"])
    .optional()
    .transform((v) => v === "true"),
  search: z.string().trim().optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(60),
});
