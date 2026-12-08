"use client";

import { ArrowLeft, Download, FolderOpen, Loader2, Upload } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { IngredientsDrawer } from "@/components/ingredients-bin/IngredientsDrawer";
import {
  FloatingPromptBar,
  type PromptDraftState,
} from "@/components/prompt-bar/FloatingPromptBar";
import { useFrameExtractor } from "@/hooks/useFrameExtractor";
import { useRealtimeGenerations } from "@/hooks/useRealtimeGenerations";
import type { GenerationCardDTO } from "@/services/generation.service";
import type { ProjectCardDTO } from "@/services/project.service";
import type { MediaAssetDTO } from "@/services/storage.service";
import type { StoryboardItemDTO } from "@/services/storyboard.service";
import type { AiModel } from "@/types/database";
import { AssetPickerModal, type PickerSlot } from "./AssetPickerModal";
import { LightboxModal } from "./LightboxModal";
import { MediaFeedGrid, type FeedFilter } from "./MediaFeedGrid";
import { StoryboardStrip } from "./StoryboardStrip";
import {
  inferAssetTypeFromFile,
  uploadProjectAssetFile,
} from "@/utils/uploadAsset";

interface ProjectStudioShellProps {
  project: ProjectCardDTO;
  models: AiModel[];
  initialAssets: MediaAssetDTO[];
  initialGenerations: GenerationCardDTO[];
}

export function ProjectStudioShell({
  project,
  models,
  initialAssets,
  initialGenerations,
}: ProjectStudioShellProps) {
  const defaultImageModel =
    models.find((m) => m.category === "image") ?? models[0];

  const [assets, setAssets] = useState<MediaAssetDTO[]>(initialAssets);
  const [generations, setGenerations] =
    useState<GenerationCardDTO[]>(initialGenerations);
  const [filter, setFilter] = useState<FeedFilter>("all");
  const [search, setSearch] = useState("");
  const [isBinOpen, setIsBinOpen] = useState(false);
  const [pickerSlot, setPickerSlot] = useState<PickerSlot | null>(null);
  const [lightboxGen, setLightboxGen] = useState<GenerationCardDTO | null>(null);
  const [lightboxAsset, setLightboxAsset] = useState<MediaAssetDTO | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isUploadingFile, setIsUploadingFile] = useState(false);
  const [isUploadingToGallery, setIsUploadingToGallery] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [isExportingStoryboard, setIsExportingStoryboard] = useState(false);
  const [storyboardItems, setStoryboardItems] = useState<StoryboardItemDTO[]>([]);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const galleryFileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/projects/${project.id}/storyboard`, { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then(
        (
          json: {
            success: boolean;
            data?: { items: StoryboardItemDTO[] };
          } | null
        ) => {
          if (!cancelled && json?.success && json.data) {
            setStoryboardItems(json.data.items);
          }
        }
      )
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [project.id]);

  const [draft, setDraft] = useState<PromptDraftState>({
    mode: "create_image",
    modelId: defaultImageModel?.id ?? "",
    prompt: "",
    aspectRatio:
      defaultImageModel?.default_params?.default_aspect_ratio ?? "9:16",
    duration: defaultImageModel?.default_params?.default_duration,
    resolution: defaultImageModel?.default_params?.default_resolution,
    batchSize: 1,
    soundEnabled: false,
    startFrame: null,
    endFrame: null,
    sourceVideo: null,
    audioVo: null,
    ingredients: [],
  });

  const { extractingId, extractAndUploadLastFrame } = useFrameExtractor();

  const refreshFeed = useCallback(async () => {
    try {
      const [genRes, assetRes] = await Promise.all([
        fetch(`/api/generations?projectId=${project.id}&includeTrashed=true&limit=100`),
        fetch(`/api/assets?projectId=${project.id}`),
      ]);
      if (genRes.ok) {
        const json = (await genRes.json()) as {
          success: boolean;
          data?: GenerationCardDTO[];
        };
        if (json.success && json.data) {
          setGenerations(json.data);
        }
      }
      if (assetRes.ok) {
        const json = (await assetRes.json()) as {
          success: boolean;
          data?: MediaAssetDTO[];
        };
        if (json.success && json.data) {
          setAssets(json.data);
        }
      }
    } catch {
      // Ignore background refresh error
    }
  }, [project.id]);

  useRealtimeGenerations({
    projectId: project.id,
    generations,
    onSyncedUpdate: (updated) => {
      setGenerations((prev) =>
        prev.map((g) => (g.id === updated.id ? updated : g))
      );
      if (updated.output_asset) {
        const outputAsset = updated.output_asset;
        setAssets((prev) =>
          prev.some((a) => a.id === outputAsset.id)
            ? prev
            : [outputAsset, ...prev]
        );
      }
    },
    onRefreshFeed: () => void refreshFeed(),
  });

  const handleSubmitGeneration = async () => {
    if (!draft.modelId) {
      setSubmitError("No AI models configured in Supabase yet.");
      return;
    }

    setSubmitError(null);
    setIsSubmitting(true);

    try {
      const res = await fetch("/api/generations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectId: project.id,
          modelId: draft.modelId,
          mode: draft.mode,
          prompt: draft.prompt,
          aspectRatio: draft.aspectRatio,
          duration: draft.duration,
          resolution: draft.resolution,
          batchSize: draft.batchSize,
          soundEnabled: draft.soundEnabled,
          startFrameAssetId: draft.startFrame?.id ?? null,
          endFrameAssetId: draft.endFrame?.id ?? null,
          sourceVideoAssetId: draft.sourceVideo?.id ?? null,
          audioAssetId: draft.audioVo?.id ?? null,
          ingredientAssetIds: draft.ingredients.map((i) => i.id),
        }),
      });

      const json = (await res.json()) as {
        success: boolean;
        message?: string;
        data?: GenerationCardDTO[];
      };

      if (!res.ok || !json.success || !json.data) {
        throw new Error(json.message || "Failed to queue generation.");
      }

      setGenerations((prev) => [...json.data!, ...prev]);
      setFilter("all");
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : "Failed to submit generation."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAddToPrompt = (asset: MediaAssetDTO) => {
    setDraft((prev) => {
      const currentModel = models.find((m) => m.id === prev.modelId);
      // In Frames to Video mode, add as Start Frame (or End Frame if Start Frame is already occupied)
      if (prev.mode === "frames_to_video") {
        if (!prev.startFrame) return { ...prev, startFrame: asset };
        if (currentModel?.supports_end_frame && !prev.endFrame) {
          return { ...prev, endFrame: asset };
        }
        return { ...prev, startFrame: asset };
      }

      // In Create Image or Ingredients mode, attach as a reference ingredient (like Flow's "Add to prompt")
      if (currentModel?.supports_ingredients) {
        if (prev.ingredients.some((i) => i.id === asset.id)) return prev;
        return { ...prev, ingredients: [...prev.ingredients, asset] };
      }

      // Fallback: switch to Frames to Video with Start Frame
      const omniOrVideo =
        models.find((m) => m.slug === "gemini-omni-flash-1-2") ??
        models.find((m) => m.category === "video" && m.supports_start_frame);
      return {
        ...prev,
        mode: "frames_to_video",
        modelId: omniOrVideo?.id ?? prev.modelId,
        startFrame: asset,
      };
    });
  };

  const handleDropAssetOnSlot = (
    targetSlot: "startFrame" | "endFrame" | "ingredients",
    assetId: string
  ) => {
    const found =
      assets.find((a) => a.id === assetId) ??
      generations.find((g) => g.output_asset?.id === assetId)?.output_asset;
    if (!found) return;
    handleAssignPickedAsset(targetSlot, found);
  };

  const handleUseAsStartFrame = (asset: MediaAssetDTO) => {
    const videoModel =
      models.find((m) => m.slug === "gemini-omni-flash-1-2") ??
      models.find((m) => m.category === "video" && m.supports_start_frame) ??
      models[0];

    setDraft((prev) => ({
      ...prev,
      mode: "frames_to_video",
      modelId:
        models.find((m) => m.id === prev.modelId)?.category === "video"
          ? prev.modelId
          : videoModel?.id ?? prev.modelId,
      startFrame: asset,
    }));
  };

  const handleUseAsEndFrame = (asset: MediaAssetDTO) => {
    const endFrameModel =
      models.find((m) => m.category === "video" && m.supports_end_frame) ??
      models.find((m) => m.category === "video");

    setDraft((prev) => ({
      ...prev,
      mode: "frames_to_video",
      modelId:
        models.find((m) => m.id === prev.modelId)?.supports_end_frame
          ? prev.modelId
          : endFrameModel?.id ?? prev.modelId,
      endFrame: asset,
    }));
  };

  const handleSyncWithVo = (asset: MediaAssetDTO) => {
    const isVideo = asset.asset_type === "video";
    const voModel = isVideo
      ? models.find(
          (m) => m.supports_audio_vo && m.default_params?.requires_source_video
        ) ?? models.find((m) => m.supports_audio_vo)
      : models.find(
          (m) =>
            m.supports_audio_vo &&
            m.supports_start_frame &&
            !m.default_params?.requires_source_video
        ) ?? models.find((m) => m.supports_audio_vo);

    setDraft((prev) => ({
      ...prev,
      mode: "voiceover_sync",
      modelId: voModel?.id ?? prev.modelId,
      ...(isVideo ? { sourceVideo: asset } : { startFrame: asset }),
    }));
  };

  const handleGrabLastFrame = async (generation: GenerationCardDTO) => {
    const videoAsset = generation.output_asset;
    if (!videoAsset?.access_url) return;

    try {
      setSubmitError(null);
      const frameAsset = await extractAndUploadLastFrame({
        generationId: generation.id,
        projectId: project.id,
        videoUrl: videoAsset.access_url,
        baseName: videoAsset.file_name.replace(/\.[^.]+$/, ""),
      });

      setAssets((prev) => [frameAsset, ...prev]);
      handleUseAsStartFrame(frameAsset);
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : "Failed to grab last video frame."
      );
    }
  };

  const handleTogglePin = async (asset: MediaAssetDTO) => {
    const nextPinned = !asset.is_pinned;
    const res = await fetch(`/api/assets/${asset.id}/pin`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isPinned: nextPinned }),
    });
    if (!res.ok) return;

    const json = (await res.json()) as {
      success: boolean;
      data?: MediaAssetDTO;
    };
    if (!json.success || !json.data) return;

    const updatedAsset = json.data;
    setAssets((prev) =>
      prev.map((a) => (a.id === updatedAsset.id ? updatedAsset : a))
    );
    setGenerations((prev) =>
      prev.map((g) =>
        g.output_asset?.id === updatedAsset.id
          ? { ...g, output_asset: updatedAsset }
          : g
      )
    );
  };

  const handleReusePrompt = (generation: GenerationCardDTO) => {
    const p = generation.params ?? {};
    setDraft((prev) => ({
      ...prev,
      mode: generation.mode,
      modelId: generation.model_id,
      prompt: generation.prompt,
      aspectRatio:
        typeof p.aspect_ratio === "string" ? p.aspect_ratio : prev.aspectRatio,
      duration: typeof p.duration === "number" ? p.duration : prev.duration,
      resolution:
        typeof p.resolution === "string" ? p.resolution : prev.resolution,
      startFrame:
        generation.start_frame_asset && !generation.start_frame_asset.is_expired
          ? generation.start_frame_asset
          : null,
      endFrame:
        generation.end_frame_asset && !generation.end_frame_asset.is_expired
          ? generation.end_frame_asset
          : null,
      sourceVideo:
        generation.source_video_asset &&
        !generation.source_video_asset.is_expired
          ? generation.source_video_asset
          : null,
      audioVo:
        generation.audio_asset && !generation.audio_asset.is_expired
          ? generation.audio_asset
          : null,
    }));
  };

  const handleMoveToTrash = async (generation: GenerationCardDTO) => {
    const res = await fetch(`/api/generations/${generation.id}/trash`, {
      method: "POST",
    });
    if (!res.ok) return;
    const json = (await res.json()) as {
      success: boolean;
      data?: GenerationCardDTO;
    };
    if (!json.success || !json.data) return;

    const updated = json.data;
    setGenerations((prev) =>
      prev.map((g) => (g.id === updated.id ? updated : g))
    );
    if (updated.output_asset) {
      const outputAsset = updated.output_asset;
      setAssets((prev) =>
        prev.map((a) => (a.id === outputAsset.id ? outputAsset : a))
      );
    }
  };

  const handleRestoreFromTrash = async (generation: GenerationCardDTO) => {
    const res = await fetch(`/api/generations/${generation.id}/restore`, {
      method: "POST",
    });
    if (!res.ok) return;
    const json = (await res.json()) as {
      success: boolean;
      data?: GenerationCardDTO;
    };
    if (!json.success || !json.data) return;

    const updated = json.data;
    setGenerations((prev) =>
      prev.map((g) => (g.id === updated.id ? updated : g))
    );
    if (updated.output_asset) {
      const outputAsset = updated.output_asset;
      setAssets((prev) =>
        prev.map((a) => (a.id === outputAsset.id ? outputAsset : a))
      );
    }
  };

  const handleDeleteForever = async (generation: GenerationCardDTO) => {
    if (
      !window.confirm(
        "Permanently delete this clip/image from Cloudflare R2 right now?"
      )
    ) {
      return;
    }

    const res = await fetch(`/api/generations/${generation.id}`, {
      method: "DELETE",
    });
    if (!res.ok) return;

    setGenerations((prev) => prev.filter((g) => g.id !== generation.id));
    if (generation.output_asset_id) {
      setAssets((prev) =>
        prev.filter((a) => a.id !== generation.output_asset_id)
      );
    }
  };

  const handleAssignPickedAsset = (slot: PickerSlot, asset: MediaAssetDTO) => {
    setDraft((prev) => {
      if (slot === "startFrame") return { ...prev, startFrame: asset };
      if (slot === "endFrame") return { ...prev, endFrame: asset };
      if (slot === "sourceVideo") return { ...prev, sourceVideo: asset };
      if (slot === "audioVo") return { ...prev, audioVo: asset };
      if (prev.ingredients.some((i) => i.id === asset.id)) return prev;
      return { ...prev, ingredients: [...prev.ingredients, asset] };
    });
  };

  const handleUseAudioAsset = (asset: MediaAssetDTO) => {
    setDraft((prev) => {
      const currentSupportsVo = models.find(
        (m) => m.id === prev.modelId
      )?.supports_audio_vo;
      const voModel = currentSupportsVo
        ? prev.modelId
        : models.find((m) => m.supports_audio_vo)?.id ?? prev.modelId;
      return {
        ...prev,
        mode: "voiceover_sync",
        modelId: voModel,
        audioVo: asset,
      };
    });
  };

  const handleDeleteAsset = async (asset: MediaAssetDTO) => {
    if (
      !window.confirm(
        `Permanently delete "${asset.file_name}" from Cloudflare R2?`
      )
    ) {
      return;
    }

    const res = await fetch(`/api/assets/${asset.id}`, { method: "DELETE" });
    if (!res.ok) {
      setSubmitError("Failed to delete asset from R2.");
      return;
    }

    setAssets((prev) => prev.filter((a) => a.id !== asset.id));
    setDraft((prev) => ({
      ...prev,
      startFrame: prev.startFrame?.id === asset.id ? null : prev.startFrame,
      endFrame: prev.endFrame?.id === asset.id ? null : prev.endFrame,
      sourceVideo: prev.sourceVideo?.id === asset.id ? null : prev.sourceVideo,
      audioVo: prev.audioVo?.id === asset.id ? null : prev.audioVo,
      ingredients: prev.ingredients.filter((i) => i.id !== asset.id),
    }));
  };

  const handleUploadFilesToGallery = async (files: FileList) => {
    const list = Array.from(files);
    if (list.length === 0) return;

    setSubmitError(null);
    setIsUploadingToGallery(true);
    try {
      for (const file of list) {
        const assetType = inferAssetTypeFromFile(file);
        const uploaded = await uploadProjectAssetFile({
          file,
          projectId: project.id,
          preferredMode: assetType === "audio" ? "vo" : "ingredient",
        });
        setAssets((prev) => [uploaded, ...prev]);
      }
      if (filter === "flagged" || filter === "trash" || filter === "expired") {
        setFilter("all");
      }
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : "Failed to upload file to gallery."
      );
    } finally {
      setIsUploadingToGallery(false);
    }
  };

  const handleDropExternalFiles = async (
    files: FileList,
    explicitSlot?: PickerSlot
  ) => {
    const list = Array.from(files);
    if (list.length === 0) return;

    setSubmitError(null);
    setIsUploadingFile(true);
    try {
      for (const file of list) {
        const assetType = inferAssetTypeFromFile(
          file,
          explicitSlot === "audioVo" ? "vo" : undefined
        );
        const uploaded = await uploadProjectAssetFile({
          file,
          projectId: project.id,
          preferredMode: assetType === "audio" ? "vo" : "ingredient",
        });

        setAssets((prev) => [uploaded, ...prev]);

        if (explicitSlot) {
          handleAssignPickedAsset(explicitSlot, uploaded);
          continue;
        }

        if (assetType === "audio") {
          setDraft((prev) => {
            const currentSupportsVo = models.find(
              (m) => m.id === prev.modelId
            )?.supports_audio_vo;
            const voModel = currentSupportsVo
              ? prev.modelId
              : models.find((m) => m.supports_audio_vo)?.id ?? prev.modelId;
            return {
              ...prev,
              mode: "voiceover_sync",
              modelId: voModel,
              audioVo: uploaded,
            };
          });
        } else if (assetType === "video") {
          handleSyncWithVo(uploaded);
        } else {
          setDraft((prev) => {
            const currentModel = models.find((m) => m.id === prev.modelId);
            if (prev.mode === "frames_to_video") {
              if (!prev.startFrame) return { ...prev, startFrame: uploaded };
              if (currentModel?.supports_end_frame && !prev.endFrame) {
                return { ...prev, endFrame: uploaded };
              }
              return { ...prev, startFrame: uploaded };
            }
            if (currentModel?.supports_ingredients) {
              return {
                ...prev,
                ingredients: [...prev.ingredients, uploaded],
              };
            }
            return { ...prev, startFrame: uploaded };
          });
        }
      }
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : "Failed to upload dropped file."
      );
    } finally {
      setIsUploadingFile(false);
    }
  };

  const handleAddToStoryboard = async (
    assetId: string,
    generationId?: string
  ) => {
    try {
      const res = await fetch(`/api/projects/${project.id}/storyboard`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ assetId, generationId: generationId ?? null }),
      });
      if (!res.ok) return;
      const json = (await res.json()) as {
        success: boolean;
        data?: StoryboardItemDTO;
      };
      if (json.success && json.data) {
        setStoryboardItems((prev) =>
          prev.some((i) => i.id === json.data!.id)
            ? prev
            : [...prev, json.data!]
        );
      }
    } catch {
      // Ignore transient error
    }
  };

  const handleReorderStoryboard = async (orderedIds: string[]) => {
    const byId = new Map(storyboardItems.map((i) => [i.id, i]));
    const reordered = orderedIds
      .map((id, idx) => {
        const item = byId.get(id);
        return item ? { ...item, sort_order: idx } : null;
      })
      .filter((i): i is StoryboardItemDTO => i !== null);
    setStoryboardItems(reordered);

    await fetch(`/api/projects/${project.id}/storyboard`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ orderedIds }),
    }).catch(() => {});
  };

  const handleRemoveFromStoryboard = async (itemId: string) => {
    setStoryboardItems((prev) => prev.filter((i) => i.id !== itemId));
    await fetch(
      `/api/projects/${project.id}/storyboard?itemId=${encodeURIComponent(itemId)}`,
      { method: "DELETE" }
    ).catch(() => {});
  };

  const handleExportStoryboardZip = async () => {
    const exportable = storyboardItems.filter(
      (item) => item.asset?.access_url && !item.asset.is_expired
    );
    if (exportable.length === 0) {
      setSubmitError("No active shots in the Storyboard to export.");
      return;
    }

    setSubmitError(null);
    setIsExportingStoryboard(true);
    try {
      const { default: JSZip } = await import("jszip");
      const zip = new JSZip();

      await Promise.all(
        exportable.map(async (item, index) => {
          const asset = item.asset!;
          const res = await fetch(`/api/assets/${asset.id}/download`);
          if (!res.ok) return;
          const blob = await res.blob();
          const num = String(index + 1).padStart(2, "0");
          const ext = asset.file_name.split(".").pop() || "mp4";
          const safeName = asset.file_name
            .replace(/\.[^.]+$/, "")
            .replace(/[^a-z0-9-_]/gi, "_")
            .slice(0, 32);
          zip.file(`${num}_${safeName}.${ext}`, blob);
        })
      );

      const content = await zip.generateAsync({ type: "blob" });
      const url = URL.createObjectURL(content);
      const a = document.createElement("a");
      a.href = url;
      const safeTitle =
        project.title
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/(^-|-$)/g, "") || "makiflow";
      a.download = `${safeTitle}-storyboard.zip`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : "Failed to export storyboard ZIP."
      );
    } finally {
      setIsExportingStoryboard(false);
    }
  };

  const handleExportShotsZip = async () => {
    const exportable = [...generations]
      .reverse()
      .filter(
        (g) =>
          !g.deleted_at &&
          g.status === "completed" &&
          g.output_asset?.access_url &&
          !g.output_asset.is_expired
      );

    if (exportable.length === 0) {
      setSubmitError("No active completed shots available to export.");
      return;
    }

    setSubmitError(null);
    setIsExporting(true);

    try {
      const { default: JSZip } = await import("jszip");
      const zip = new JSZip();

      await Promise.all(
        exportable.map(async (gen, index) => {
          const asset = gen.output_asset!;
          const res = await fetch(`/api/assets/${asset.id}/download`);
          if (!res.ok) return;
          const blob = await res.blob();
          const num = String(index + 1).padStart(2, "0");
          const ext = asset.file_name.split(".").pop() || "mp4";
          const safeModel = (gen.model?.slug ?? "shot").replace(/[^a-z0-9-]/gi, "");
          zip.file(`${num}_${safeModel}_${gen.id.slice(0, 6)}.${ext}`, blob);
        })
      );

      const content = await zip.generateAsync({ type: "blob" });
      const url = URL.createObjectURL(content);
      const a = document.createElement("a");
      a.href = url;
      const safeTitle =
        project.title
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/(^-|-$)/g, "") || "makiflow";
      a.download = `${safeTitle}-shots.zip`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : "Failed to export ZIP archive."
      );
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 pt-5 pb-48 sm:px-6">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link
            href="/"
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-border bg-surface text-muted transition hover:bg-surface-elevated hover:text-foreground"
            title="Back to Visual Project Hub"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg font-semibold tracking-tight">
                {project.title}
              </h1>
              {project.client_tag && (
                <span className="rounded-full border border-border bg-surface-elevated px-2.5 py-0.5 text-[11px] font-medium text-muted">
                  {project.client_tag}
                </span>
              )}
            </div>
            <p className="text-xs text-muted">
              {generations.length} shot{generations.length === 1 ? "" : "s"} ·{" "}
              {assets.length} R2 asset{assets.length === 1 ? "" : "s"}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={galleryFileInputRef}
            type="file"
            multiple
            accept="image/*,video/*,audio/*"
            className="hidden"
            onChange={(e) => {
              if (e.target.files && e.target.files.length > 0) {
                void handleUploadFilesToGallery(e.target.files);
                e.target.value = "";
              }
            }}
          />

          <button
            type="button"
            disabled={isUploadingToGallery}
            onClick={() => galleryFileInputRef.current?.click()}
            title="Upload images, clips, or .mp3 VOs straight into Project Gallery"
            className="inline-flex items-center gap-2 rounded-full border border-border bg-surface px-4 py-2 text-xs font-medium transition hover:bg-surface-elevated disabled:opacity-50"
          >
            {isUploadingToGallery ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Upload className="h-3.5 w-3.5" />
            )}
            Upload Media
          </button>

          <button
            type="button"
            disabled={isExporting}
            onClick={() => void handleExportShotsZip()}
            title="Download all active shots numbered for CapCut"
            className="inline-flex items-center gap-2 rounded-full border border-border bg-surface px-4 py-2 text-xs font-medium transition hover:bg-surface-elevated disabled:opacity-50"
          >
            {isExporting ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Download className="h-3.5 w-3.5" />
            )}
            Export ZIP
          </button>

          <button
            type="button"
            onClick={() => setIsBinOpen((prev) => !prev)}
            className="inline-flex items-center gap-2 rounded-full border border-border bg-surface px-4 py-2 text-xs font-medium transition hover:bg-surface-elevated"
          >
            <FolderOpen className="h-3.5 w-3.5" />
            Ingredients &amp; VO Bin ({assets.length})
          </button>
        </div>
      </div>

      <StoryboardStrip
        items={storyboardItems}
        isExporting={isExportingStoryboard}
        onAddAsset={(assetId) => void handleAddToStoryboard(assetId)}
        onReorder={(orderedIds) => void handleReorderStoryboard(orderedIds)}
        onRemove={(itemId) => void handleRemoveFromStoryboard(itemId)}
        onExportStoryboardZip={() => void handleExportStoryboardZip()}
        onPreviewAsset={(asset) => {
          setLightboxGen(null);
          setLightboxAsset(asset);
        }}
      />

      <MediaFeedGrid
        generations={generations}
        assets={assets}
        filter={filter}
        onFilterChange={setFilter}
        search={search}
        onSearchChange={setSearch}
        extractingId={extractingId}
        storyboardAssetIds={new Set(storyboardItems.map((i) => i.asset_id))}
        onAddToStoryboard={(assetId, genId) =>
          void handleAddToStoryboard(assetId, genId)
        }
        isUploadingToGallery={isUploadingToGallery}
        onDropFilesToGallery={(files) => void handleUploadFilesToGallery(files)}
        onPickUploadFiles={() => galleryFileInputRef.current?.click()}
        onAddToPrompt={handleAddToPrompt}
        onUseAsStartFrame={handleUseAsStartFrame}
        onUseAsEndFrame={handleUseAsEndFrame}
        onGrabLastFrame={(gen) => void handleGrabLastFrame(gen)}
        onSyncWithVo={handleSyncWithVo}
        onUseAudioAsset={handleUseAudioAsset}
        onTogglePin={(asset) => void handleTogglePin(asset)}
        onDeleteAsset={(asset) => void handleDeleteAsset(asset)}
        onExpandAsset={(asset) => {
          setLightboxGen(null);
          setLightboxAsset(asset);
        }}
        onReusePrompt={handleReusePrompt}
        onMoveToTrash={(gen) => void handleMoveToTrash(gen)}
        onRestoreFromTrash={(gen) => void handleRestoreFromTrash(gen)}
        onDeleteForever={(gen) => void handleDeleteForever(gen)}
        onExpand={(gen) => {
          setLightboxAsset(null);
          setLightboxGen(gen);
        }}
      />

      <FloatingPromptBar
        models={models}
        draft={draft}
        onChangeDraft={setDraft}
        onOpenAssetPicker={setPickerSlot}
        onDropAssetOnSlot={handleDropAssetOnSlot}
        onDropFiles={handleDropExternalFiles}
        isUploadingFile={isUploadingFile}
        onSubmit={handleSubmitGeneration}
        isSubmitting={isSubmitting}
        errorMsg={submitError}
      />

      <IngredientsDrawer
        projectId={project.id}
        isOpen={isBinOpen}
        onClose={() => setIsBinOpen(false)}
        assets={assets}
        onAssetUploaded={(asset) => setAssets((prev) => [asset, ...prev])}
        onAssetDeleted={(assetId) =>
          setAssets((prev) => prev.filter((a) => a.id !== assetId))
        }
        onSelectForPrompt={(asset) => {
          if (asset.asset_type === "audio") {
            setDraft((prev) => ({
              ...prev,
              mode: "voiceover_sync",
              audioVo: asset,
            }));
          } else if (asset.asset_type === "video") {
            handleSyncWithVo(asset);
          } else {
            handleUseAsStartFrame(asset);
          }
          setIsBinOpen(false);
        }}
      />

      <AssetPickerModal
        projectId={project.id}
        slot={pickerSlot}
        assets={assets}
        onClose={() => setPickerSlot(null)}
        onUploaded={(asset) => setAssets((prev) => [asset, ...prev])}
        onSelect={(asset) => {
          if (pickerSlot) handleAssignPickedAsset(pickerSlot, asset);
        }}
      />

      <LightboxModal
        generation={lightboxGen}
        asset={lightboxAsset}
        onClose={() => {
          setLightboxGen(null);
          setLightboxAsset(null);
        }}
        onUseAsStartFrame={handleUseAsStartFrame}
        onGrabLastFrame={(gen) => void handleGrabLastFrame(gen)}
        onTogglePin={(asset) => void handleTogglePin(asset)}
        onReusePrompt={handleReusePrompt}
      />
    </div>
  );
}
