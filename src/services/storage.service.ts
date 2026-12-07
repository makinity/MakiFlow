import crypto from "node:crypto";
import {
  ALLOWED_AUDIO_MIME_TYPES,
  ALLOWED_IMAGE_MIME_TYPES,
  ALLOWED_VIDEO_MIME_TYPES,
  GENERATION_EXPIRY_DAYS,
  MAX_UPLOAD_BYTES,
  R2_PREFIXES,
} from "@/constants/storage";
import type { AuthenticatedContext } from "@/lib/auth";
import {
  copyObjectInR2,
  createPresignedUploadUrl,
  deleteObjectFromR2,
  getAssetAccessUrl,
  uploadBufferToR2,
} from "@/lib/r2";
import {
  createAssetRepo,
  deleteAssetByIdRepo,
  getAssetByIdRepo,
  listAssetsByProjectRepo,
  updateAssetPinRepo,
} from "@/repositories/asset.repository";
import {
  getProjectByIdRepo,
  updateProjectRepo,
} from "@/repositories/project.repository";
import type {
  AssetType,
  MediaAsset,
  SourceType,
  StoragePrefix,
} from "@/types/database";

export interface MediaAssetDTO extends MediaAsset {
  access_url: string | null;
}

function getExtensionFromMime(mimeType: string, fileName: string): string {
  const mimeMap: Record<string, string> = {
    "image/png": "png",
    "image/jpeg": "jpg",
    "image/webp": "webp",
    "video/mp4": "mp4",
    "video/webm": "webm",
    "video/quicktime": "mov",
    "audio/mpeg": "mp3",
    "audio/mp3": "mp3",
    "audio/wav": "wav",
    "audio/x-wav": "wav",
    "audio/mp4": "m4a",
    "audio/aac": "aac",
    "audio/ogg": "ogg",
  };

  if (mimeMap[mimeType]) return mimeMap[mimeType];
  const dotIdx = fileName.lastIndexOf(".");
  if (dotIdx !== -1) {
    return fileName.slice(dotIdx + 1).toLowerCase().replace(/[^a-z0-9]/g, "") || "bin";
  }
  return "bin";
}

function validateMimeMatchesType(assetType: AssetType, mimeType: string): boolean {
  if (assetType === "image") {
    return (ALLOWED_IMAGE_MIME_TYPES as readonly string[]).includes(mimeType);
  }
  if (assetType === "video") {
    return (ALLOWED_VIDEO_MIME_TYPES as readonly string[]).includes(mimeType);
  }
  return (ALLOWED_AUDIO_MIME_TYPES as readonly string[]).includes(mimeType);
}

export function computeExpiryIso(days = GENERATION_EXPIRY_DAYS): string {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString();
}

export async function attachAccessUrl(asset: MediaAsset): Promise<MediaAssetDTO> {
  const isNowExpired =
    asset.is_expired ||
    (!asset.is_pinned &&
      asset.expires_at !== null &&
      new Date(asset.expires_at).getTime() <= Date.now());

  if (isNowExpired) {
    return {
      ...asset,
      is_expired: true,
      access_url: null,
    };
  }

  let accessUrl: string | null = null;
  try {
    accessUrl = await getAssetAccessUrl(asset.r2_key);
  } catch {
    accessUrl = null;
  }

  return {
    ...asset,
    access_url: accessUrl,
  };
}

export async function createPresignedAssetUploadService(input: {
  projectId: string;
  fileName: string;
  mimeType: string;
  fileSizeBytes: number;
  assetType: AssetType;
  sourceType: "upload_ingredient" | "upload_vo" | "extracted_frame";
}): Promise<{
  uploadUrl: string;
  r2Key: string;
  storagePrefix: StoragePrefix;
}> {
  if (!validateMimeMatchesType(input.assetType, input.mimeType)) {
    throw new Error(
      `MIME type "${input.mimeType}" is not allowed for ${input.assetType} uploads.`
    );
  }

  const maxBytes = MAX_UPLOAD_BYTES[input.assetType];
  if (input.fileSizeBytes > maxBytes) {
    throw new Error(
      `File size exceeds limit of ${Math.round(maxBytes / (1024 * 1024))} MB for ${input.assetType}.`
    );
  }

  const project = await getProjectByIdRepo(input.projectId);
  if (!project) {
    throw new Error("Project not found.");
  }

  // Reusable ingredients and voiceovers go straight to pinned/ so they do not auto-expire in 60 days.
  const storagePrefix: StoragePrefix =
    input.sourceType === "upload_ingredient" || input.sourceType === "upload_vo"
      ? R2_PREFIXES.PINNED
      : R2_PREFIXES.GENERATIONS;

  const ext = getExtensionFromMime(input.mimeType, input.fileName);
  const r2Key = `${storagePrefix}/${input.projectId}/${crypto.randomUUID()}.${ext}`;

  const uploadUrl = await createPresignedUploadUrl({
    key: r2Key,
    contentType: input.mimeType,
  });

  return { uploadUrl, r2Key, storagePrefix };
}

export async function confirmAssetUploadService(
  ctx: AuthenticatedContext,
  input: {
    projectId: string;
    r2Key: string;
    storagePrefix: StoragePrefix;
    assetType: AssetType;
    sourceType: SourceType;
    fileName: string;
    mimeType: string;
    fileSizeBytes: number;
    durationSeconds?: number | null;
    width?: number | null;
    height?: number | null;
    isPinned?: boolean;
  }
): Promise<MediaAssetDTO> {
  const project = await getProjectByIdRepo(input.projectId);
  if (!project) {
    throw new Error("Project not found.");
  }

  const expectedPrefix = `${input.storagePrefix}/${input.projectId}/`;
  if (!input.r2Key.startsWith(expectedPrefix)) {
    throw new Error("Invalid R2 key prefix for project.");
  }

  const isPinned =
    input.isPinned ?? input.storagePrefix === R2_PREFIXES.PINNED;

  const asset = await createAssetRepo({
    project_id: input.projectId,
    uploaded_by: ctx.userId,
    r2_key: input.r2Key,
    storage_prefix: input.storagePrefix,
    asset_type: input.assetType,
    source_type: input.sourceType,
    file_name: input.fileName,
    mime_type: input.mimeType,
    file_size_bytes: input.fileSizeBytes,
    duration_seconds: input.durationSeconds ?? null,
    width: input.width ?? null,
    height: input.height ?? null,
    is_pinned: isPinned,
    expires_at: isPinned ? null : computeExpiryIso(),
  });

  await updateProjectRepo(input.projectId, {
    last_activity_at: new Date().toISOString(),
    ...(!project.cover_asset_id && input.assetType !== "audio"
      ? { cover_asset_id: asset.id }
      : {}),
  });

  return attachAccessUrl(asset);
}

export async function directUploadAssetService(
  ctx: AuthenticatedContext,
  input: {
    projectId: string;
    fileName: string;
    mimeType: string;
    buffer: Buffer;
    assetType: AssetType;
    sourceType: "upload_ingredient" | "upload_vo" | "extracted_frame";
    durationSeconds?: number | null;
    width?: number | null;
    height?: number | null;
  }
): Promise<MediaAssetDTO> {
  if (!validateMimeMatchesType(input.assetType, input.mimeType)) {
    throw new Error(
      `MIME type "${input.mimeType}" is not allowed for ${input.assetType} uploads.`
    );
  }

  const maxBytes = MAX_UPLOAD_BYTES[input.assetType];
  if (input.buffer.byteLength > maxBytes) {
    throw new Error(
      `File size exceeds limit of ${Math.round(maxBytes / (1024 * 1024))} MB.`
    );
  }

  const project = await getProjectByIdRepo(input.projectId);
  if (!project) {
    throw new Error("Project not found.");
  }

  const storagePrefix: StoragePrefix =
    input.sourceType === "upload_ingredient" || input.sourceType === "upload_vo"
      ? R2_PREFIXES.PINNED
      : R2_PREFIXES.GENERATIONS;

  const ext = getExtensionFromMime(input.mimeType, input.fileName);
  const r2Key = `${storagePrefix}/${input.projectId}/${crypto.randomUUID()}.${ext}`;

  await uploadBufferToR2({
    key: r2Key,
    body: input.buffer,
    contentType: input.mimeType,
  });

  const isPinned = storagePrefix === R2_PREFIXES.PINNED;
  const asset = await createAssetRepo({
    project_id: input.projectId,
    uploaded_by: ctx.userId,
    r2_key: r2Key,
    storage_prefix: storagePrefix,
    asset_type: input.assetType,
    source_type: input.sourceType,
    file_name: input.fileName,
    mime_type: input.mimeType,
    file_size_bytes: input.buffer.byteLength,
    duration_seconds: input.durationSeconds ?? null,
    width: input.width ?? null,
    height: input.height ?? null,
    is_pinned: isPinned,
    expires_at: isPinned ? null : computeExpiryIso(),
  });

  await updateProjectRepo(input.projectId, {
    last_activity_at: new Date().toISOString(),
    ...(!project.cover_asset_id && input.assetType !== "audio"
      ? { cover_asset_id: asset.id }
      : {}),
  });

  return attachAccessUrl(asset);
}

export async function listProjectAssetsService(params: {
  projectId: string;
  sourceTypes?: SourceType[];
  assetTypes?: AssetType[];
}): Promise<MediaAssetDTO[]> {
  const rows = await listAssetsByProjectRepo(params);
  return Promise.all(rows.map(attachAccessUrl));
}

export async function moveAssetPrefixInR2(params: {
  asset: MediaAsset;
  targetPrefix: StoragePrefix;
  isPinned: boolean;
  expiresAt: string | null;
}): Promise<MediaAsset | null> {
  const { asset, targetPrefix, isPinned, expiresAt } = params;
  const filePart = asset.r2_key.split("/").slice(1).join("/");
  const nextR2Key = `${targetPrefix}/${filePart}`;

  if (nextR2Key !== asset.r2_key && !asset.is_expired) {
    await copyObjectInR2(asset.r2_key, nextR2Key);
    await deleteObjectFromR2(asset.r2_key);
  }

  return updateAssetPinRepo(asset.id, {
    r2_key: nextR2Key,
    storage_prefix: targetPrefix,
    is_pinned: isPinned,
    expires_at: expiresAt,
  });
}

export async function togglePinAssetService(
  assetId: string,
  isPinned: boolean
): Promise<MediaAssetDTO | null> {
  const asset = await getAssetByIdRepo(assetId);
  if (!asset) return null;

  if (asset.is_expired) {
    throw new Error("Cannot pin or unpin an expired media asset.");
  }

  if (asset.storage_prefix === R2_PREFIXES.TRASH) {
    throw new Error("Restore this item from Bin before pinning.");
  }

  const targetPrefix: StoragePrefix = isPinned
    ? R2_PREFIXES.PINNED
    : R2_PREFIXES.GENERATIONS;

  if (asset.storage_prefix === targetPrefix && asset.is_pinned === isPinned) {
    return attachAccessUrl(asset);
  }

  const updated = await moveAssetPrefixInR2({
    asset,
    targetPrefix,
    isPinned,
    expiresAt: isPinned ? null : computeExpiryIso(),
  });

  if (!updated) return null;
  return attachAccessUrl(updated);
}

export async function deleteAssetService(
  ctx: AuthenticatedContext,
  assetId: string
): Promise<{ ok: true } | { ok: false; reason: "not_found" | "forbidden" }> {
  const asset = await getAssetByIdRepo(assetId);
  if (!asset) return { ok: false, reason: "not_found" };

  if (ctx.profile.role !== "admin" && asset.uploaded_by !== ctx.userId) {
    return { ok: false, reason: "forbidden" };
  }

  if (!asset.is_expired) {
    try {
      await deleteObjectFromR2(asset.r2_key);
    } catch {
      // Ignore if R2 object already expired or was removed.
    }
  }

  await deleteAssetByIdRepo(assetId);
  return { ok: true };
}
