"use client";

import { Check, Mic, X } from "lucide-react";
import { UploadDropzone } from "@/components/ingredients-bin/UploadDropzone";
import type { MediaAssetDTO } from "@/services/storage.service";
import { formatDurationSeconds } from "@/utils/formatters";

export type PickerSlot =
  | "startFrame"
  | "endFrame"
  | "sourceVideo"
  | "audioVo"
  | "ingredients";

interface AssetPickerModalProps {
  projectId: string;
  slot: PickerSlot | null;
  assets: MediaAssetDTO[];
  onClose: () => void;
  onUploaded: (asset: MediaAssetDTO) => void;
  onSelect: (asset: MediaAssetDTO) => void;
}

const SLOT_TITLES: Record<PickerSlot, string> = {
  startFrame: "Select Start / Portrait Frame",
  endFrame: "Select End Frame",
  sourceVideo: "Select Source Video for Lip Sync",
  audioVo: "Select or Upload .mp3 Voiceover",
  ingredients: "Add Ingredient Reference",
};

export function AssetPickerModal({
  projectId,
  slot,
  assets,
  onClose,
  onUploaded,
  onSelect,
}: AssetPickerModalProps) {
  if (!slot) return null;

  const eligible = assets.filter((a) => {
    if (a.is_expired || !a.access_url) return false;
    if (slot === "audioVo") return a.asset_type === "audio";
    if (slot === "sourceVideo") return a.asset_type === "video";
    return a.asset_type === "image";
  });

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 px-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="flex max-h-[82vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-border bg-surface shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-border px-5 py-3.5">
          <h2 className="text-sm font-semibold">{SLOT_TITLES[slot]}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close picker"
            className="rounded-full p-1.5 text-muted hover:bg-surface-elevated hover:text-foreground"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="border-b border-border px-5 py-3.5">
          <UploadDropzone
            projectId={projectId}
            mode={slot === "audioVo" ? "vo" : "ingredient"}
            onUploaded={(asset) => {
              onUploaded(asset);
              if (
                (slot === "audioVo" && asset.asset_type === "audio") ||
                (slot === "sourceVideo" && asset.asset_type === "video") ||
                (slot !== "audioVo" &&
                  slot !== "sourceVideo" &&
                  asset.asset_type === "image")
              ) {
                onSelect(asset);
                onClose();
              }
            }}
          />
        </div>

        <div className="flex-1 overflow-y-auto p-5">
          {eligible.length === 0 ? (
            <p className="py-10 text-center text-xs text-muted">
              No compatible assets in this project yet. Upload one above or
              generate one first!
            </p>
          ) : slot === "audioVo" ? (
            <div className="space-y-2">
              {eligible.map((vo) => (
                <div
                  key={vo.id}
                  className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-surface-elevated p-3"
                >
                  <div className="flex min-w-0 flex-1 items-center gap-2.5">
                    <Mic className="h-4 w-4 shrink-0 text-emerald-400" />
                    <div className="min-w-0">
                      <p className="truncate text-xs font-medium">
                        {vo.file_name}
                      </p>
                      <p className="text-[11px] text-muted">
                        {formatDurationSeconds(vo.duration_seconds)}
                      </p>
                    </div>
                  </div>
                  {vo.access_url && (
                    <audio
                      controls
                      src={vo.access_url}
                      className="hidden h-7 w-44 sm:block"
                    />
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      onSelect(vo);
                      onClose();
                    }}
                    className="inline-flex items-center gap-1 rounded-full bg-accent px-3 py-1.5 text-xs font-medium text-accent-foreground"
                  >
                    <Check className="h-3.5 w-3.5" />
                    Select
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {eligible.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    onSelect(item);
                    onClose();
                  }}
                  className="group overflow-hidden rounded-2xl border border-border bg-surface-elevated text-left transition hover:border-foreground/50"
                >
                  <div className="aspect-video w-full bg-black">
                    {item.asset_type === "video" ? (
                      <video
                        src={item.access_url ?? undefined}
                        muted
                        playsInline
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <img
                        src={item.access_url ?? undefined}
                        alt={item.file_name}
                        className="h-full w-full object-cover transition group-hover:scale-105"
                      />
                    )}
                  </div>
                  <p className="truncate px-2.5 py-1.5 text-[11px] font-medium">
                    {item.file_name}
                  </p>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
