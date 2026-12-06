import { z } from "zod";
import {
  ALLOWED_AUDIO_MIME_TYPES,
  ALLOWED_IMAGE_MIME_TYPES,
  ALLOWED_VIDEO_MIME_TYPES,
} from "@/constants/storage";

const ALL_ALLOWED_MIMES = [
  ...ALLOWED_IMAGE_MIME_TYPES,
  ...ALLOWED_VIDEO_MIME_TYPES,
  ...ALLOWED_AUDIO_MIME_TYPES,
] as const;

export const presignAssetSchema = z.object({
  projectId: z.string().uuid("Valid projectId is required."),
  fileName: z.string().trim().min(1).max(255),
  mimeType: z.string().refine(
    (val) => (ALL_ALLOWED_MIMES as readonly string[]).includes(val),
    { message: "Unsupported file MIME type." }
  ),
  fileSizeBytes: z.number().int().positive("File cannot be empty."),
  assetType: z.enum(["image", "video", "audio"]),
  sourceType: z.enum(["upload_ingredient", "upload_vo", "extracted_frame"]),
});

export const confirmAssetSchema = z.object({
  projectId: z.string().uuid("Valid projectId is required."),
  r2Key: z.string().trim().min(1),
  storagePrefix: z.enum(["generations", "pinned"]),
  assetType: z.enum(["image", "video", "audio"]),
  sourceType: z.enum([
    "upload_ingredient",
    "upload_vo",
    "extracted_frame",
    "ai_generated",
  ]),
  fileName: z.string().trim().min(1).max(255),
  mimeType: z.string().trim().min(1),
  fileSizeBytes: z.number().int().nonnegative(),
  durationSeconds: z.number().nonnegative().optional().nullable(),
  width: z.number().int().positive().optional().nullable(),
  height: z.number().int().positive().optional().nullable(),
  isPinned: z.boolean().optional(),
});

export const pinAssetSchema = z.object({
  isPinned: z.boolean(),
});
