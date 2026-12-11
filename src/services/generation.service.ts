import crypto from "node:crypto";
import { R2_PREFIXES, TRASH_EXPIRY_DAYS } from "@/constants/storage";
import type { AuthenticatedContext } from "@/lib/auth";
import {
  createKieTask,
  getKieTaskStatus,
  uploadFileUrlToKie,
} from "@/lib/kie";
import {
  deleteObjectFromR2,
  getAssetAccessUrl,
  uploadRemoteUrlToR2,
} from "@/lib/r2";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import {
  deleteAssetByIdRepo,
  getAssetByIdRepo,
} from "@/repositories/asset.repository";
import {
  createGenerationRepo,
  deleteGenerationAdminRepo,
  getGenerationByIdAdminRepo,
  getGenerationByKieTaskIdAdminRepo,
  getGenerationJoinedByIdRepo,
  insertGenerationIngredientsRepo,
  listGenerationsByProjectRepo,
  updateGenerationAdminRepo,
  type GenerationJoinedRow,
} from "@/repositories/generation.repository";
import { getModelByIdRepo } from "@/repositories/model.repository";
import { getProjectByIdRepo } from "@/repositories/project.repository";
import { buildProviderCreateTaskInput } from "@/services/ai-provider.service";
import { parseKieTaskPayload } from "@/services/kie-adapter.service";
import {
  attachAccessUrl,
  computeExpiryIso,
  moveAssetPrefixInR2,
  type MediaAssetDTO,
} from "@/services/storage.service";
import type { AiModel, GenerationMode, MediaAsset } from "@/types/database";

export interface GenerationCardDTO
  extends Omit<
    GenerationJoinedRow,
    | "output_asset"
    | "start_frame_asset"
    | "end_frame_asset"
    | "source_video_asset"
    | "audio_asset"
  > {
  output_asset: MediaAssetDTO | null;
  start_frame_asset: MediaAssetDTO | null;
  end_frame_asset: MediaAssetDTO | null;
  source_video_asset: MediaAssetDTO | null;
  audio_asset: MediaAssetDTO | null;
}

async function mapGenerationRowToDTO(
  row: GenerationJoinedRow
): Promise<GenerationCardDTO> {
  const [
    output_asset,
    start_frame_asset,
    end_frame_asset,
    source_video_asset,
    audio_asset,
  ] = await Promise.all([
    row.output_asset ? attachAccessUrl(row.output_asset) : Promise.resolve(null),
    row.start_frame_asset
      ? attachAccessUrl(row.start_frame_asset)
      : Promise.resolve(null),
    row.end_frame_asset
      ? attachAccessUrl(row.end_frame_asset)
      : Promise.resolve(null),
    row.source_video_asset
      ? attachAccessUrl(row.source_video_asset)
      : Promise.resolve(null),
    row.audio_asset ? attachAccessUrl(row.audio_asset) : Promise.resolve(null),
  ]);

  return {
    ...row,
    output_asset,
    start_frame_asset,
    end_frame_asset,
    source_video_asset,
    audio_asset,
  };
}

async function resolveAssetForKie(assetId: string | null | undefined): Promise<{
  asset: MediaAsset | null;
  kieUrl: string | null;
}> {
  if (!assetId) return { asset: null, kieUrl: null };
  const asset = await getAssetByIdRepo(assetId);
  if (!asset) {
    throw new Error(`Referenced asset (${assetId}) was not found.`);
  }
  if (asset.is_expired) {
    throw new Error(`Referenced asset "${asset.file_name}" has expired.`);
  }

  const r2Url = await getAssetAccessUrl(asset.r2_key, 1800);
  try {
    const uploadedUrl = await uploadFileUrlToKie({
      fileUrl: r2Url,
      fileName: asset.file_name,
    });
    return { asset, kieUrl: uploadedUrl };
  } catch {
    // Fallback to direct R2 URL if Kie upload helper fails or R2 public URL is used directly
    return { asset, kieUrl: r2Url };
  }
}

function validateGenerationRequestAgainstModel(params: {
  model: AiModel;
  mode: GenerationMode;
  prompt: string;
  startFrame: MediaAsset | null;
  endFrame: MediaAsset | null;
  sourceVideo: MediaAsset | null;
  audioVo: MediaAsset | null;
  ingredientsCount: number;
}): { effectiveDuration?: number } {
  const { model } = params;
  const dp = model.default_params ?? {};

  if (!params.prompt && !dp.audio_required) {
    throw new Error("Please enter a prompt before generating.");
  }

  if (params.endFrame && !model.supports_end_frame) {
    throw new Error(`${model.display_name} does not support an End Frame.`);
  }

  if (params.ingredientsCount > 0 && !model.supports_ingredients) {
    throw new Error(`${model.display_name} does not support Ingredients.`);
  }

  if (dp.audio_required && !params.audioVo) {
    throw new Error(
      `${model.display_name} requires an .mp3 / audio VO track.`
    );
  }

  if (dp.requires_source_video && !params.sourceVideo) {
    throw new Error(
      `${model.display_name} requires a Source Video clip to lip-sync.`
    );
  }

  if (
    model.category === "lip_sync" &&
    !dp.requires_source_video &&
    model.supports_start_frame &&
    !params.startFrame
  ) {
    throw new Error(
      `${model.display_name} requires a Portrait / Start Frame image.`
    );
  }

  if (params.audioVo) {
    if (!model.supports_audio_vo) {
      throw new Error(`${model.display_name} does not accept audio VO inputs.`);
    }
    const audioLen = params.audioVo.duration_seconds;
    if (
      audioLen !== null &&
      model.max_audio_seconds !== null &&
      audioLen > model.max_audio_seconds
    ) {
      throw new Error(
        `VO duration (${audioLen.toFixed(1)}s) exceeds ${model.display_name} limit of ${model.max_audio_seconds}s.`
      );
    }

    if (
      params.sourceVideo?.duration_seconds &&
      audioLen &&
      audioLen > params.sourceVideo.duration_seconds + 0.5
    ) {
      throw new Error(
        `VO track (${audioLen.toFixed(1)}s) is longer than the source video (${params.sourceVideo.duration_seconds.toFixed(1)}s).`
      );
    }

    if (dp.duration_mode === "matches_audio" && audioLen) {
      return { effectiveDuration: Math.ceil(audioLen) };
    }
  }

  return {};
}

export async function listGenerationsService(params: {
  projectId: string;
  filter: "all" | "image" | "video" | "pinned" | "expired" | "trash";
  includeTrashed?: boolean;
  search?: string;
  page: number;
  limit: number;
}) {
  const { rows, total } = await listGenerationsByProjectRepo(params);
  const items = await Promise.all(rows.map(mapGenerationRowToDTO));

  return {
    items,
    pagination: {
      page: params.page,
      limit: params.limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / params.limit)),
    },
  };
}

export async function createGenerationBatchService(
  ctx: AuthenticatedContext,
  input: {
    projectId: string;
    modelId: string;
    mode: GenerationMode;
    prompt: string;
    aspectRatio?: string;
    duration?: number;
    resolution?: string;
    batchSize: number;
    soundEnabled?: boolean;
    startFrameAssetId?: string | null;
    endFrameAssetId?: string | null;
    sourceVideoAssetId?: string | null;
    audioAssetId?: string | null;
    ingredientAssetIds: string[];
  }
): Promise<GenerationCardDTO[]> {
  const project = await getProjectByIdRepo(input.projectId);
  if (!project) {
    throw new Error("Project not found.");
  }

  const model = await getModelByIdRepo(input.modelId);
  if (!model || !model.is_enabled) {
    throw new Error("Selected AI model is unavailable.");
  }

  const [startResolved, endResolved, sourceVideoResolved, audioResolved] =
    await Promise.all([
      resolveAssetForKie(input.startFrameAssetId),
      resolveAssetForKie(input.endFrameAssetId),
      resolveAssetForKie(input.sourceVideoAssetId),
      resolveAssetForKie(input.audioAssetId),
    ]);

  const ingredientResolved = await Promise.all(
    input.ingredientAssetIds.map((id) => resolveAssetForKie(id))
  );

  const { effectiveDuration } = validateGenerationRequestAgainstModel({
    model,
    mode: input.mode,
    prompt: input.prompt,
    startFrame: startResolved.asset,
    endFrame: endResolved.asset,
    sourceVideo: sourceVideoResolved.asset,
    audioVo: audioResolved.asset,
    ingredientsCount: ingredientResolved.length,
  });

  const maxBatch = Math.min(4, model.default_params?.max_batch_size ?? 1);
  const finalBatchSize =
    model.category === "image" ? Math.min(input.batchSize, maxBatch) : 1;

  const finalDuration = effectiveDuration ?? input.duration;
  const batchId = crypto.randomUUID();

  const kieInput = buildProviderCreateTaskInput(model, {
    mode: input.mode,
    prompt: input.prompt,
    aspectRatio: input.aspectRatio,
    duration: finalDuration,
    resolution: input.resolution,
    soundEnabled: input.soundEnabled,
    startFrameUrl: startResolved.kieUrl,
    endFrameUrl: endResolved.kieUrl,
    sourceVideoUrl: sourceVideoResolved.kieUrl,
    audioUrl: audioResolved.kieUrl,
    ingredientUrls: ingredientResolved
      .map((item) => item.kieUrl)
      .filter((u): u is string => Boolean(u)),
  });

  const appUrl = process.env.NEXT_PUBLIC_APP_URL?.replace(/\/+$/, "");
  const webhookSecret = process.env.KIE_WEBHOOK_SECRET;
  const callBackUrl =
    appUrl && appUrl.startsWith("https://")
      ? `${appUrl}/api/webhooks/kie${
          webhookSecret ? `?token=${encodeURIComponent(webhookSecret)}` : ""
        }`
      : undefined;

  const createdIds: string[] = [];

  for (let i = 0; i < finalBatchSize; i++) {
    const gen = await createGenerationRepo({
      project_id: input.projectId,
      user_id: ctx.userId,
      model_id: model.id,
      batch_id: batchId,
      mode: input.mode,
      prompt: input.prompt,
      params: {
        aspect_ratio: input.aspectRatio ?? null,
        duration: finalDuration ?? null,
        resolution: input.resolution ?? null,
        sound_enabled: input.soundEnabled ?? null,
      },
      start_frame_asset_id: startResolved.asset?.id ?? null,
      end_frame_asset_id: endResolved.asset?.id ?? null,
      source_video_asset_id: sourceVideoResolved.asset?.id ?? null,
      audio_asset_id: audioResolved.asset?.id ?? null,
    });

    if (input.ingredientAssetIds.length > 0) {
      await insertGenerationIngredientsRepo(gen.id, input.ingredientAssetIds);
    }

    try {
      const taskRes = await createKieTask({
        model: model.kie_model_id,
        ...(callBackUrl ? { callBackUrl } : {}),
        input: kieInput,
      });

      const taskId = taskRes.data?.taskId || taskRes.data?.recordId;
      if (!taskId) {
        throw new Error("Kie.ai did not return a taskId.");
      }

      await updateGenerationAdminRepo(gen.id, {
        kie_task_id: taskId,
        status: "processing",
      });
    } catch (err) {
      await updateGenerationAdminRepo(gen.id, {
        status: "failed",
        error_message:
          err instanceof Error ? err.message : "Failed to submit Kie.ai task.",
        completed_at: new Date().toISOString(),
      });
    }

    createdIds.push(gen.id);
  }

  const joinedRows = await Promise.all(
    createdIds.map((id) => getGenerationJoinedByIdRepo(id))
  );

  return Promise.all(
    joinedRows
      .filter((r): r is GenerationJoinedRow => r !== null)
      .map(mapGenerationRowToDTO)
  );
}

function inferOutputAssetDetails(
  url: string,
  contentType: string,
  mode: GenerationMode
): { assetType: "image" | "video"; ext: string; mime: string } {
  const lowerUrl = url.toLowerCase();
  const isVideo =
    contentType.startsWith("video/") ||
    lowerUrl.includes(".mp4") ||
    lowerUrl.includes(".webm") ||
    mode !== "create_image";

  if (isVideo) {
    return {
      assetType: "video",
      ext: lowerUrl.includes(".webm") ? "webm" : "mp4",
      mime: contentType.startsWith("video/") ? contentType : "video/mp4",
    };
  }

  return {
    assetType: "image",
    ext: lowerUrl.includes(".webp")
      ? "webp"
      : lowerUrl.includes(".jpg") || lowerUrl.includes(".jpeg")
        ? "jpg"
        : "png",
    mime: contentType.startsWith("image/") ? contentType : "image/png",
  };
}

export async function ingestKieTaskUpdateService(params: {
  kieTaskId?: string;
  generationId?: string;
  rawPayload: unknown;
}) {
  const generation = params.generationId
    ? await getGenerationByIdAdminRepo(params.generationId)
    : params.kieTaskId
      ? await getGenerationByKieTaskIdAdminRepo(params.kieTaskId)
      : null;

  if (!generation) {
    return null;
  }

  if (generation.status === "completed" && generation.output_asset_id) {
    return generation;
  }

  const parsed = parseKieTaskPayload(params.rawPayload);

  if (parsed.status === "processing") {
    return generation;
  }

  if (parsed.status === "failed" || !parsed.resultUrl) {
    return updateGenerationAdminRepo(generation.id, {
      status: "failed",
      credits_used: parsed.creditsUsed,
      error_message: parsed.errorMessage ?? "Kie.ai generation failed.",
      completed_at: new Date().toISOString(),
    });
  }

  // Stream finished media straight from Kie.ai URL to Cloudflare R2 generations/ (60-day expiry)
  const inferred = inferOutputAssetDetails(
    parsed.resultUrl,
    "",
    generation.mode
  );
  const r2Key = `${R2_PREFIXES.GENERATIONS}/${generation.project_id}/${crypto.randomUUID()}.${inferred.ext}`;

  const uploaded = await uploadRemoteUrlToR2({
    sourceUrl: parsed.resultUrl,
    targetKey: r2Key,
    fallbackContentType: inferred.mime,
  });

  const finalDetails = inferOutputAssetDetails(
    parsed.resultUrl,
    uploaded.contentType,
    generation.mode
  );

  const admin = createSupabaseAdminClient();
  const { data: asset, error: assetErr } = await admin
    .from("media_assets")
    .insert({
      project_id: generation.project_id,
      uploaded_by: generation.user_id,
      r2_key: r2Key,
      storage_prefix: R2_PREFIXES.GENERATIONS,
      asset_type: finalDetails.assetType,
      source_type: "ai_generated",
      file_name: `makiflow-${generation.id.slice(0, 8)}.${finalDetails.ext}`,
      mime_type: finalDetails.mime,
      file_size_bytes: uploaded.sizeBytes,
      duration_seconds:
        typeof generation.params?.duration === "number"
          ? generation.params.duration
          : null,
      is_pinned: false,
      expires_at: computeExpiryIso(),
    })
    .select("*")
    .single<MediaAsset>();

  if (assetErr || !asset) {
    throw new Error(
      `Failed to save generated media asset: ${assetErr?.message}`
    );
  }

  const updated = await updateGenerationAdminRepo(generation.id, {
    status: "completed",
    output_asset_id: asset.id,
    credits_used: parsed.creditsUsed,
    error_message: null,
    completed_at: new Date().toISOString(),
  });

  await admin
    .from("projects")
    .update({
      last_activity_at: new Date().toISOString(),
      cover_asset_id: asset.id,
    })
    .eq("id", generation.project_id);

  return updated;
}

export async function syncGenerationStatusService(generationId: string) {
  const existing = await getGenerationJoinedByIdRepo(generationId);
  if (!existing) return null;

  if (
    existing.status === "completed" ||
    existing.status === "failed" ||
    !existing.kie_task_id
  ) {
    return mapGenerationRowToDTO(existing);
  }

  const kieStatus = await getKieTaskStatus(existing.kie_task_id);
  await ingestKieTaskUpdateService({
    generationId: existing.id,
    kieTaskId: existing.kie_task_id,
    rawPayload: kieStatus,
  });

  const refreshed = await getGenerationJoinedByIdRepo(generationId);
  return refreshed ? mapGenerationRowToDTO(refreshed) : null;
}

export async function moveGenerationToTrashService(
  generationId: string
): Promise<GenerationCardDTO | null> {
  const existing = await getGenerationJoinedByIdRepo(generationId);
  if (!existing) return null;

  const nowIso = new Date().toISOString();
  const purgeAfterIso = computeExpiryIso(TRASH_EXPIRY_DAYS);

  if (existing.output_asset_id) {
    const outputAsset = await getAssetByIdRepo(existing.output_asset_id);
    if (outputAsset && !outputAsset.is_expired) {
      await moveAssetPrefixInR2({
        asset: outputAsset,
        targetPrefix: R2_PREFIXES.TRASH,
        isPinned: false,
        expiresAt: purgeAfterIso,
      });
    }

    // Reassign project cover if it pointed to this trashed output
    const admin = createSupabaseAdminClient();
    const { data: proj } = await admin
      .from("projects")
      .select("cover_asset_id")
      .eq("id", existing.project_id)
      .maybeSingle<{ cover_asset_id: string | null }>();

    if (proj?.cover_asset_id === existing.output_asset_id) {
      const { data: fallback } = await admin
        .from("generations")
        .select("output_asset_id")
        .eq("project_id", existing.project_id)
        .is("deleted_at", null)
        .neq("id", generationId)
        .not("output_asset_id", "is", null)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle<{ output_asset_id: string | null }>();

      await admin
        .from("projects")
        .update({ cover_asset_id: fallback?.output_asset_id ?? null })
        .eq("id", existing.project_id);
    }
  }

  await updateGenerationAdminRepo(generationId, {
    deleted_at: nowIso,
    purge_after: purgeAfterIso,
  });

  const refreshed = await getGenerationJoinedByIdRepo(generationId);
  return refreshed ? mapGenerationRowToDTO(refreshed) : null;
}

export async function restoreGenerationFromTrashService(
  generationId: string
): Promise<GenerationCardDTO | null> {
  const existing = await getGenerationJoinedByIdRepo(generationId);
  if (!existing) return null;

  if (existing.output_asset_id) {
    const outputAsset = await getAssetByIdRepo(existing.output_asset_id);
    if (outputAsset && !outputAsset.is_expired) {
      await moveAssetPrefixInR2({
        asset: outputAsset,
        targetPrefix: R2_PREFIXES.GENERATIONS,
        isPinned: false,
        expiresAt: computeExpiryIso(),
      });
    }
  }

  await updateGenerationAdminRepo(generationId, {
    deleted_at: null,
    purge_after: null,
  });

  const refreshed = await getGenerationJoinedByIdRepo(generationId);
  return refreshed ? mapGenerationRowToDTO(refreshed) : null;
}

export async function permanentlyDeleteGenerationService(
  ctx: AuthenticatedContext,
  generationId: string
): Promise<{ ok: true } | { ok: false; reason: "not_found" | "forbidden" }> {
  const existing = await getGenerationByIdAdminRepo(generationId);
  if (!existing) return { ok: false, reason: "not_found" };

  if (ctx.profile.role !== "admin" && existing.user_id !== ctx.userId) {
    return { ok: false, reason: "forbidden" };
  }

  const outputAssetId = existing.output_asset_id;
  await deleteGenerationAdminRepo(generationId);

  if (outputAssetId) {
    const asset = await getAssetByIdRepo(outputAssetId);
    if (asset) {
      if (!asset.is_expired) {
        try {
          await deleteObjectFromR2(asset.r2_key);
        } catch {
          // Ignore if already expired in R2
        }
      }
      await deleteAssetByIdRepo(asset.id);
    }
  }

  return { ok: true };
}
