"use client";

import {
  AlertTriangle,
  Film,
  ImageIcon,
  Layers,
  Loader2,
  Mic,
  Plus,
  Send,
  Volume2,
  X,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import type { MediaAssetDTO } from "@/services/storage.service";
import type { AiModel, GenerationMode } from "@/types/database";
import { formatDurationSeconds } from "@/utils/formatters";

export interface PromptDraftState {
  mode: GenerationMode;
  modelId: string;
  prompt: string;
  aspectRatio: string;
  duration: number | undefined;
  resolution: string | undefined;
  batchSize: number;
  soundEnabled: boolean;
  startFrame: MediaAssetDTO | null;
  endFrame: MediaAssetDTO | null;
  sourceVideo: MediaAssetDTO | null;
  audioVo: MediaAssetDTO | null;
  ingredients: MediaAssetDTO[];
}

interface FloatingPromptBarProps {
  models: AiModel[];
  draft: PromptDraftState;
  onChangeDraft: (updater: (prev: PromptDraftState) => PromptDraftState) => void;
  onOpenAssetPicker: (targetSlot: "startFrame" | "endFrame" | "sourceVideo" | "audioVo" | "ingredients") => void;
  onDropAssetOnSlot: (
    targetSlot: "startFrame" | "endFrame" | "ingredients",
    assetId: string
  ) => void;
  onDropFiles: (
    files: FileList,
    targetSlot?: "startFrame" | "endFrame" | "sourceVideo" | "audioVo" | "ingredients"
  ) => Promise<void>;
  isUploadingFile: boolean;
  onSubmit: () => Promise<void>;
  isSubmitting: boolean;
  errorMsg: string | null;
}

const MODES: { id: GenerationMode; label: string; icon: typeof ImageIcon }[] = [
  { id: "create_image", label: "Create Image", icon: ImageIcon },
  { id: "frames_to_video", label: "Frames to Video", icon: Film },
  { id: "ingredients", label: "Ingredients", icon: Layers },
  { id: "voiceover_sync", label: "VO / Lip Sync", icon: Mic },
];

function modelMatchesMode(model: AiModel, mode: GenerationMode): boolean {
  if (mode === "create_image") return model.category === "image";
  if (mode === "frames_to_video") {
    return model.category === "video" && model.supports_start_frame;
  }
  if (mode === "ingredients") return model.supports_ingredients;
  if (mode === "voiceover_sync") return model.supports_audio_vo;
  return true;
}

export function FloatingPromptBar({
  models,
  draft,
  onChangeDraft,
  onOpenAssetPicker,
  onDropAssetOnSlot,
  onDropFiles,
  isUploadingFile,
  onSubmit,
  isSubmitting,
  errorMsg,
}: FloatingPromptBarProps) {
  const [isExpanded, setIsExpanded] = useState(true);
  const [isDraggingExternal, setIsDraggingExternal] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    const maxHeight = 220;
    const nextHeight = Math.min(el.scrollHeight, maxHeight);
    el.style.height = `${Math.max(44, nextHeight)}px`;
    el.style.overflowY = el.scrollHeight > maxHeight ? "auto" : "hidden";
  }, [draft.prompt]);

  const compatibleModels = useMemo(() => {
    const filtered = models.filter((m) => modelMatchesMode(m, draft.mode));
    return filtered.length > 0 ? filtered : models;
  }, [models, draft.mode]);

  const activeModel = useMemo(
    () =>
      compatibleModels.find((m) => m.id === draft.modelId) ??
      compatibleModels[0] ??
      null,
    [compatibleModels, draft.modelId]
  );

  // Ensure selected model & defaults stay aligned with active mode
  useEffect(() => {
    if (!activeModel) return;
    if (draft.modelId !== activeModel.id) {
      const dp = activeModel.default_params ?? {};
      onChangeDraft((prev) => ({
        ...prev,
        modelId: activeModel.id,
        aspectRatio:
          activeModel.allowed_aspect_ratios.includes(prev.aspectRatio)
            ? prev.aspectRatio
            : dp.default_aspect_ratio ??
              activeModel.allowed_aspect_ratios[0] ??
              "9:16",
        duration:
          dp.default_duration ?? activeModel.allowed_durations[0] ?? undefined,
        resolution: dp.default_resolution ?? undefined,
        soundEnabled: Boolean(dp.supports_sound),
      }));
    }
  }, [activeModel, draft.modelId, onChangeDraft]);

  const dp = activeModel?.default_params ?? {};
  const durationMode = dp.duration_mode ?? "none";
  const allowedResolutions = dp.allowed_resolutions ?? [];
  const maxBatch = Math.min(4, dp.max_batch_size ?? 1);
  const requiresSourceVideo = Boolean(dp.requires_source_video);
  const audioRequired = Boolean(dp.audio_required);

  const voDuration = draft.audioVo?.duration_seconds ?? null;
  const maxAudioSeconds = activeModel?.max_audio_seconds ?? null;
  const isVoTooLong =
    voDuration !== null &&
    maxAudioSeconds !== null &&
    voDuration > maxAudioSeconds;

  const isSourceVideoTooShort =
    requiresSourceVideo &&
    voDuration !== null &&
    draft.sourceVideo?.duration_seconds !== null &&
    draft.sourceVideo?.duration_seconds !== undefined &&
    voDuration > draft.sourceVideo.duration_seconds + 0.5;

  const handleModeSwitch = (nextMode: GenerationMode) => {
    const nextModels = models.filter((m) => modelMatchesMode(m, nextMode));
    const nextModel = nextModels[0] ?? models[0];
    onChangeDraft((prev) => ({
      ...prev,
      mode: nextMode,
      modelId: nextModel?.id ?? prev.modelId,
      aspectRatio:
        nextModel?.default_params?.default_aspect_ratio ??
        nextModel?.allowed_aspect_ratios[0] ??
        prev.aspectRatio,
      duration:
        nextModel?.default_params?.default_duration ??
        nextModel?.allowed_durations[0] ??
        prev.duration,
      resolution: nextModel?.default_params?.default_resolution ?? prev.resolution,
    }));
  };

  return (
    <div className="fixed bottom-4 left-1/2 z-30 w-[calc(100%-1.5rem)] max-w-4xl -translate-x-1/2">
      <div
        onDragEnter={(e) => {
          if (e.dataTransfer.types.includes("Files")) {
            e.preventDefault();
            setIsDraggingExternal(true);
          }
        }}
        onDragOver={(e) => {
          if (e.dataTransfer.types.includes("Files")) {
            e.preventDefault();
            setIsDraggingExternal(true);
          }
        }}
        onDragLeave={(e) => {
          if (e.currentTarget === e.target) {
            setIsDraggingExternal(false);
          }
        }}
        onDrop={(e) => {
          if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
            e.preventDefault();
            setIsDraggingExternal(false);
            void onDropFiles(e.dataTransfer.files);
          }
        }}
        className={`relative rounded-3xl border bg-surface p-3 shadow-[0_16px_48px_rgba(0,0,0,0.4),0_0_0_1px_rgba(59,130,246,0.12)] backdrop-blur-2xl transition ${
          isDraggingExternal
            ? "border-accent ring-2 ring-accent/40"
            : "border-[var(--border-strong)]"
        }`}
      >
        {(isDraggingExternal || isUploadingFile) && (
          <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center gap-2 rounded-3xl bg-background/85 text-xs font-medium text-foreground backdrop-blur-sm">
            {isUploadingFile ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin text-accent" />
                <span>Uploading dropped file to Cloudflare R2...</span>
              </>
            ) : (
              <span>Drop image, video, or .mp3 VO here to attach</span>
            )}
          </div>
        )}
        {/* Top bar: Mode Switcher + Model Selector */}
        <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1 rounded-full bg-surface-elevated p-1">
            {MODES.map((m) => {
              const Icon = m.icon;
              const isActive = draft.mode === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => handleModeSwitch(m.id)}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium transition ${
                    isActive
                      ? "bg-accent text-accent-foreground shadow-sm"
                      : "text-muted hover:text-foreground"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">{m.label}</span>
                  <span className="sm:hidden">{m.label.split(" ")[0]}</span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2">
            {activeModel && (
              <select
                value={activeModel.id}
                onChange={(e) => {
                  const chosen = models.find((m) => m.id === e.target.value);
                  if (!chosen) return;
                  onChangeDraft((prev) => ({
                    ...prev,
                    modelId: chosen.id,
                    aspectRatio: chosen.allowed_aspect_ratios.includes(
                      prev.aspectRatio
                    )
                      ? prev.aspectRatio
                      : chosen.default_params?.default_aspect_ratio ??
                        chosen.allowed_aspect_ratios[0] ??
                        "9:16",
                    duration:
                      chosen.default_params?.default_duration ??
                      chosen.allowed_durations[0] ??
                      undefined,
                    resolution:
                      chosen.default_params?.default_resolution ?? undefined,
                  }));
                }}
                aria-label="Select AI Model"
                className="max-w-[210px] rounded-full border border-border bg-surface-elevated px-3 py-1 text-xs font-medium outline-none"
              >
                {compatibleModels.map((model) => (
                  <option key={model.id} value={model.id}>
                    {model.display_name}
                  </option>
                ))}
              </select>
            )}

            <button
              type="button"
              onClick={() => setIsExpanded((v) => !v)}
              className="rounded-full border border-border px-2.5 py-1 text-[11px] text-muted hover:bg-surface-elevated hover:text-foreground sm:hidden"
            >
              {isExpanded ? "Hide slots" : "Slots"}
            </button>

            {(draft.prompt.length > 0 ||
              draft.startFrame ||
              draft.endFrame ||
              draft.sourceVideo ||
              draft.audioVo ||
              draft.ingredients.length > 0) && (
              <button
                type="button"
                onClick={() =>
                  onChangeDraft((prev) => ({
                    ...prev,
                    prompt: "",
                    startFrame: null,
                    endFrame: null,
                    sourceVideo: null,
                    audioVo: null,
                    ingredients: [],
                  }))
                }
                title="Clear prompt & attached frames/VO"
                aria-label="Clear prompt and attachments"
                className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-border bg-surface-elevated text-muted transition hover:bg-background hover:text-foreground"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Dynamic Capability Slots */}
        {activeModel && isExpanded && (
          <div className="mb-2.5 flex flex-wrap items-center gap-2">
            {/* Start Frame / Portrait Image */}
            {activeModel.supports_start_frame && !requiresSourceVideo && (
              <SlotChip
                label={
                  activeModel.category === "lip_sync"
                    ? "Portrait Frame"
                    : "Start Frame"
                }
                asset={draft.startFrame}
                onPick={() => onOpenAssetPicker("startFrame")}
                onClear={() =>
                  onChangeDraft((prev) => ({ ...prev, startFrame: null }))
                }
                onDropAsset={(assetId) =>
                  onDropAssetOnSlot("startFrame", assetId)
                }
                onDropFiles={(files) => void onDropFiles(files, "startFrame")}
              />
            )}

            {/* End Frame */}
            {activeModel.supports_end_frame && (
              <SlotChip
                label="End Frame"
                asset={draft.endFrame}
                onPick={() => onOpenAssetPicker("endFrame")}
                onClear={() =>
                  onChangeDraft((prev) => ({ ...prev, endFrame: null }))
                }
                onDropAsset={(assetId) =>
                  onDropAssetOnSlot("endFrame", assetId)
                }
                onDropFiles={(files) => void onDropFiles(files, "endFrame")}
              />
            )}

            {/* Source Video (for Video + VO Lip Sync) */}
            {requiresSourceVideo && (
              <SlotChip
                label="Source Video"
                asset={draft.sourceVideo}
                onPick={() => onOpenAssetPicker("sourceVideo")}
                onClear={() =>
                  onChangeDraft((prev) => ({ ...prev, sourceVideo: null }))
                }
                onDropFiles={(files) => void onDropFiles(files, "sourceVideo")}
              />
            )}

            {/* Ingredients (multi-reference) */}
            {activeModel.supports_ingredients && (
              <div className="flex flex-wrap items-center gap-1.5">
                {draft.ingredients.map((ing) => (
                  <div
                    key={ing.id}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-surface-elevated px-2 py-1 text-[11px]"
                  >
                    {ing.access_url && (
                      <img
                        src={ing.access_url}
                        alt={ing.file_name}
                        className="h-5 w-5 rounded object-cover"
                      />
                    )}
                    <span className="max-w-[80px] truncate">{ing.file_name}</span>
                    <button
                      type="button"
                      onClick={() =>
                        onChangeDraft((prev) => ({
                          ...prev,
                          ingredients: prev.ingredients.filter(
                            (i) => i.id !== ing.id
                          ),
                        }))
                      }
                      aria-label="Remove ingredient"
                      className="text-muted hover:text-foreground"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                ))}

                {draft.ingredients.length < (dp.max_ingredients ?? 4) && (
                  <button
                    type="button"
                    onClick={() => onOpenAssetPicker("ingredients")}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
                        setIsDraggingExternal(false);
                        void onDropFiles(e.dataTransfer.files, "ingredients");
                        return;
                      }
                      const assetId = e.dataTransfer.getData(
                        "application/makiflow-asset-id"
                      );
                      if (assetId) onDropAssetOnSlot("ingredients", assetId);
                    }}
                    className="inline-flex items-center gap-1 rounded-xl border border-dashed border-border bg-surface-elevated/60 px-2.5 py-1.5 text-[11px] font-medium text-muted transition hover:border-foreground/40 hover:text-foreground"
                  >
                    <Plus className="h-3 w-3" />
                    Ingredient
                  </button>
                )}
              </div>
            )}

            {/* MP3 VO Audio Slot */}
            {activeModel.supports_audio_vo && (
              <div className="flex flex-wrap items-center gap-2">
                {draft.audioVo ? (
                  <div className="inline-flex items-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-1 text-[11px]">
                    <Mic className="h-3.5 w-3.5 text-emerald-400" />
                    <span className="max-w-[130px] truncate font-medium">
                      {draft.audioVo.file_name}
                    </span>
                    <span className="rounded bg-black/20 px-1.5 py-0.5 font-mono text-[10px]">
                      {formatDurationSeconds(draft.audioVo.duration_seconds)}
                    </span>
                    {draft.audioVo.access_url && (
                      <audio
                        controls
                        src={draft.audioVo.access_url}
                        className="h-6 w-32"
                      />
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        onChangeDraft((prev) => ({ ...prev, audioVo: null }))
                      }
                      aria-label="Remove VO track"
                      className="text-muted hover:text-foreground"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => onOpenAssetPicker("audioVo")}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => {
                      if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
                        e.preventDefault();
                        e.stopPropagation();
                        setIsDraggingExternal(false);
                        void onDropFiles(e.dataTransfer.files, "audioVo");
                      }
                    }}
                    className={`inline-flex items-center gap-1.5 rounded-xl border border-dashed px-3 py-1.5 text-[11px] font-medium transition ${
                      audioRequired
                        ? "border-amber-500/50 bg-amber-500/10 text-amber-300 hover:bg-amber-500/20"
                        : "border-border bg-surface-elevated/60 text-muted hover:border-foreground/40 hover:text-foreground"
                    }`}
                  >
                    <Plus className="h-3 w-3" />
                    Add .mp3 VO {audioRequired ? "(required)" : "(optional)"}
                  </button>
                )}
              </div>
            )}
          </div>
        )}

        {/* VO Validation Warnings */}
        {(isVoTooLong || isSourceVideoTooShort) && (
          <div className="mb-2 flex items-center gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 px-3 py-1.5 text-xs text-amber-300">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
            <span>
              {isVoTooLong
                ? `Selected VO (${formatDurationSeconds(voDuration)}) exceeds ${activeModel?.display_name} max (${maxAudioSeconds}s).`
                : `VO (${formatDurationSeconds(voDuration)}) is longer than the selected Source Video (${formatDurationSeconds(draft.sourceVideo?.duration_seconds)}).`}
            </span>
          </div>
        )}

        {errorMsg && (
          <div className="mb-2 rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-1.5 text-xs text-red-400">
            {errorMsg}
          </div>
        )}

        {/* Prompt Input + Generate Button */}
        <div className="flex items-end gap-2">
          <textarea
            ref={textareaRef}
            rows={1}
            value={draft.prompt}
            onChange={(e) =>
              onChangeDraft((prev) => ({ ...prev, prompt: e.target.value }))
            }
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                void onSubmit();
              }
            }}
            placeholder={
              draft.mode === "create_image"
                ? "Describe the keyframe image to generate..."
                : draft.mode === "voiceover_sync"
                  ? "Optional expression, camera motion, or delivery notes for your VO..."
                  : "Describe camera motion, action, and lighting between frames..."
            }
            className="min-h-[44px] max-h-[220px] flex-1 resize-none rounded-2xl border border-border bg-surface-elevated px-3.5 py-2.5 text-sm leading-relaxed outline-none placeholder:text-muted focus:border-foreground/40"
          />

          <button
            type="button"
            disabled={isSubmitting || isVoTooLong || isSourceVideoTooShort}
            onClick={() => void onSubmit()}
            className="inline-flex h-11 shrink-0 items-center gap-2 rounded-full bg-accent px-5 text-xs font-semibold text-accent-foreground transition hover:opacity-90 disabled:opacity-50"
          >
            {isSubmitting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Send className="h-4 w-4" />
            )}
            <span className="hidden sm:inline">Generate</span>
          </button>
        </div>

        {/* Bottom Dynamic Parameter Pills */}
        {activeModel && (
          <div className="mt-2.5 flex flex-wrap items-center gap-2 text-[11px]">
            {/* Aspect Ratio */}
            {activeModel.allowed_aspect_ratios.length > 0 && (
              <select
                value={draft.aspectRatio}
                onChange={(e) =>
                  onChangeDraft((prev) => ({
                    ...prev,
                    aspectRatio: e.target.value,
                  }))
                }
                aria-label="Aspect ratio"
                className="rounded-full border border-border bg-surface-elevated px-2.5 py-1 font-medium outline-none"
              >
                {activeModel.allowed_aspect_ratios.map((ratio) => (
                  <option key={ratio} value={ratio}>
                    {ratio}
                  </option>
                ))}
              </select>
            )}

            {/* Duration Controls */}
            {durationMode === "matches_audio" ? (
              <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 font-medium text-emerald-300">
                <Mic className="h-3 w-3" />
                {voDuration !== null
                  ? `Auto length: ${formatDurationSeconds(voDuration)} (VO)`
                  : "Length matches .mp3 VO"}
              </span>
            ) : (
              activeModel.allowed_durations.length > 0 && (
                <select
                  value={draft.duration ?? activeModel.allowed_durations[0]}
                  onChange={(e) =>
                    onChangeDraft((prev) => ({
                      ...prev,
                      duration: Number(e.target.value),
                    }))
                  }
                  aria-label="Clip duration"
                  className="rounded-full border border-border bg-surface-elevated px-2.5 py-1 font-medium outline-none"
                >
                  {activeModel.allowed_durations.map((sec) => (
                    <option key={sec} value={sec}>
                      {sec}s
                    </option>
                  ))}
                </select>
              )
            )}

            {/* Resolution */}
            {allowedResolutions.length > 0 && (
              <select
                value={draft.resolution ?? allowedResolutions[0]}
                onChange={(e) =>
                  onChangeDraft((prev) => ({
                    ...prev,
                    resolution: e.target.value,
                  }))
                }
                aria-label="Resolution"
                className="rounded-full border border-border bg-surface-elevated px-2.5 py-1 font-medium outline-none"
              >
                {allowedResolutions.map((res) => (
                  <option key={res} value={res}>
                    {res}
                  </option>
                ))}
              </select>
            )}

            {/* Batch Output Count for Images */}
            {activeModel.category === "image" && maxBatch > 1 && (
              <select
                value={draft.batchSize}
                onChange={(e) =>
                  onChangeDraft((prev) => ({
                    ...prev,
                    batchSize: Number(e.target.value),
                  }))
                }
                aria-label="Outputs per prompt"
                className="rounded-full border border-border bg-surface-elevated px-2.5 py-1 font-medium outline-none"
              >
                {Array.from({ length: maxBatch }, (_, i) => i + 1).map((n) => (
                  <option key={n} value={n}>
                    x{n} {n === 1 ? "output" : "outputs"}
                  </option>
                ))}
              </select>
            )}

            {/* Native Audio Toggle (Veo) */}
            {dp.supports_sound && (
              <button
                type="button"
                onClick={() =>
                  onChangeDraft((prev) => ({
                    ...prev,
                    soundEnabled: !prev.soundEnabled,
                  }))
                }
                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 font-medium transition ${
                  draft.soundEnabled
                    ? "border-foreground/40 bg-accent text-accent-foreground"
                    : "border-border bg-surface-elevated text-muted"
                }`}
              >
                <Volume2 className="h-3 w-3" />
                Audio {draft.soundEnabled ? "On" : "Off"}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function SlotChip({
  label,
  asset,
  onPick,
  onClear,
  onDropAsset,
  onDropFiles,
}: {
  label: string;
  asset: MediaAssetDTO | null;
  onPick: () => void;
  onClear: () => void;
  onDropAsset?: (assetId: string) => void;
  onDropFiles?: (files: FileList) => void;
}) {
  if (!asset) {
    return (
      <button
        type="button"
        onClick={onPick}
        onDragOver={(e) => {
          if (onDropAsset || onDropFiles) e.preventDefault();
        }}
        onDrop={(e) => {
          if (onDropFiles && e.dataTransfer.files && e.dataTransfer.files.length > 0) {
            e.preventDefault();
            e.stopPropagation();
            onDropFiles(e.dataTransfer.files);
            return;
          }
          if (!onDropAsset) return;
          e.preventDefault();
          const assetId = e.dataTransfer.getData("application/makiflow-asset-id");
          if (assetId) onDropAsset(assetId);
        }}
        className="inline-flex items-center gap-1 rounded-xl border border-dashed border-border bg-surface-elevated/60 px-2.5 py-1.5 text-[11px] font-medium text-muted transition hover:border-foreground/40 hover:text-foreground"
      >
        <Plus className="h-3 w-3" />
        {label}
      </button>
    );
  }

  return (
    <div className="inline-flex items-center gap-1.5 rounded-xl border border-foreground/25 bg-surface-elevated px-2 py-1 text-[11px]">
      {asset.access_url &&
        (asset.asset_type === "video" ? (
          <video
            src={asset.access_url}
            muted
            className="h-6 w-6 rounded object-cover"
          />
        ) : (
          <img
            src={asset.access_url}
            alt={asset.file_name}
            className="h-6 w-6 rounded object-cover"
          />
        ))}
      <div className="flex flex-col leading-tight">
        <span className="text-[10px] text-muted">{label}</span>
        <span className="max-w-[90px] truncate font-medium">
          {asset.file_name}
        </span>
      </div>
      <button
        type="button"
        onClick={onClear}
        aria-label={`Remove ${label}`}
        className="ml-0.5 rounded p-0.5 text-muted hover:text-foreground"
      >
        <X className="h-3 w-3" />
      </button>
    </div>
  );
}
