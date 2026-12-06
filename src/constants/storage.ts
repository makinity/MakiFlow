export const R2_PREFIXES = {
  GENERATIONS: "generations",
  PINNED: "pinned",
  TRASH: "trash",
} as const;

export const GENERATION_EXPIRY_DAYS = 60;
export const TRASH_EXPIRY_DAYS = 7;

export const ALLOWED_IMAGE_MIME_TYPES = [
  "image/png",
  "image/jpeg",
  "image/webp",
] as const;

export const ALLOWED_VIDEO_MIME_TYPES = [
  "video/mp4",
  "video/webm",
  "video/quicktime",
] as const;

export const ALLOWED_AUDIO_MIME_TYPES = [
  "audio/mpeg",
  "audio/mp3",
  "audio/wav",
  "audio/x-wav",
  "audio/mp4",
  "audio/aac",
  "audio/ogg",
] as const;

export const MAX_UPLOAD_BYTES = {
  image: 20 * 1024 * 1024, // 20 MB
  video: 200 * 1024 * 1024, // 200 MB
  audio: 50 * 1024 * 1024, // 50 MB
} as const;

export const DEFAULT_ASPECT_RATIOS = ["16:9", "9:16", "1:1"] as const;
