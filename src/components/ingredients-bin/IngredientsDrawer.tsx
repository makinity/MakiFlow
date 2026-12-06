"use client";

import { ImageIcon, Mic, Pin, Trash2, X } from "lucide-react";
import { useState } from "react";
import type { MediaAssetDTO } from "@/services/storage.service";
import { formatBytes, formatDurationSeconds } from "@/utils/formatters";
import { UploadDropzone } from "./UploadDropzone";

interface IngredientsDrawerProps {
  projectId: string;
  isOpen: boolean;
  onClose: () => void;
  assets: MediaAssetDTO[];
  onAssetUploaded: (asset: MediaAssetDTO) => void;
  onAssetDeleted: (assetId: string) => void;
  onSelectForPrompt?: (asset: MediaAssetDTO) => void;
}

export function IngredientsDrawer({
  projectId,
  isOpen,
  onClose,
  assets,
  onAssetUploaded,
  onAssetDeleted,
  onSelectForPrompt,
}: IngredientsDrawerProps) {
  const [tab, setTab] = useState<"ingredient" | "vo">("ingredient");

  if (!isOpen) return null;

  const ingredients = assets.filter(
    (a) =>
      a.asset_type !== "audio" &&
      (a.source_type === "upload_ingredient" ||
        a.source_type === "extracted_frame" ||
        a.is_pinned)
  );
  const voiceovers = assets.filter((a) => a.asset_type === "audio");

  const handleDelete = async (id: string) => {
    const res = await fetch(`/api/assets/${id}`, { method: "DELETE" });
    if (res.ok) {
      onAssetDeleted(id);
    }
  };

  return (
    <aside className="fixed top-14 right-0 bottom-0 z-40 flex w-full max-w-sm flex-col border-l border-border bg-surface shadow-2xl">
      <div className="flex items-center justify-between border-b border-border px-4 py-3">
        <div>
          <h2 className="text-sm font-semibold">Ingredients &amp; VO Bin</h2>
          <p className="text-[11px] text-muted">
            Pinned in Cloudflare R2 (exempt from 60d purge)
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close bin"
          className="rounded-full p-1.5 text-muted hover:bg-surface-elevated hover:text-foreground"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="flex gap-1.5 border-b border-border px-4 py-2.5">
        <button
          type="button"
          onClick={() => setTab("ingredient")}
          className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition ${
            tab === "ingredient"
              ? "bg-accent text-accent-foreground"
              : "bg-surface-elevated text-muted hover:text-foreground"
          }`}
        >
          <ImageIcon className="h-3.5 w-3.5" />
          Ingredients ({ingredients.length})
        </button>
        <button
          type="button"
          onClick={() => setTab("vo")}
          className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition ${
            tab === "vo"
              ? "bg-accent text-accent-foreground"
              : "bg-surface-elevated text-muted hover:text-foreground"
          }`}
        >
          <Mic className="h-3.5 w-3.5" />
          Voiceovers ({voiceovers.length})
        </button>
      </div>

      <div className="p-4">
        <UploadDropzone
          projectId={projectId}
          mode={tab}
          onUploaded={onAssetUploaded}
        />
      </div>

      <div className="flex-1 space-y-2.5 overflow-y-auto px-4 pb-6">
        {tab === "ingredient" ? (
          ingredients.length === 0 ? (
            <p className="py-10 text-center text-xs text-muted">
              No pinned ingredients yet. Upload a character, product shot, or
              reference frame above.
            </p>
          ) : (
            <div className="grid grid-cols-2 gap-2.5">
              {ingredients.map((asset) => (
                <div
                  key={asset.id}
                  className="group relative overflow-hidden rounded-xl border border-border bg-surface-elevated"
                >
                  <div className="aspect-square w-full bg-black/30">
                    {asset.access_url ? (
                      asset.asset_type === "video" ? (
                        <video
                          src={asset.access_url}
                          muted
                          playsInline
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <img
                          src={asset.access_url}
                          alt={asset.file_name}
                          className="h-full w-full object-cover"
                        />
                      )
                    ) : (
                      <div className="flex h-full items-center justify-center text-[11px] text-muted">
                        Unavailable
                      </div>
                    )}
                  </div>

                  <div className="flex items-center justify-between gap-1 px-2 py-1.5">
                    <span className="truncate text-[11px] font-medium">
                      {asset.file_name}
                    </span>
                    <div className="flex items-center gap-0.5">
                      {asset.is_pinned && (
                        <Pin className="h-3 w-3 text-amber-400" />
                      )}
                      <button
                        type="button"
                        onClick={() => void handleDelete(asset.id)}
                        aria-label="Delete ingredient"
                        className="rounded p-1 text-muted hover:text-red-400"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  </div>

                  {onSelectForPrompt && asset.access_url && (
                    <button
                      type="button"
                      onClick={() => onSelectForPrompt(asset)}
                      className="absolute inset-x-2 top-2 rounded-full bg-black/75 px-2.5 py-1 text-[11px] font-medium text-white opacity-0 backdrop-blur transition group-hover:opacity-100"
                    >
                      Use in Prompt
                    </button>
                  )}
                </div>
              ))}
            </div>
          )
        ) : voiceovers.length === 0 ? (
          <p className="py-10 text-center text-xs text-muted">
            No `.mp3` voiceover tracks uploaded yet.
          </p>
        ) : (
          voiceovers.map((vo) => (
            <div
              key={vo.id}
              className="rounded-2xl border border-border bg-surface-elevated p-3 space-y-2"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate text-xs font-medium">{vo.file_name}</p>
                  <p className="text-[11px] text-muted">
                    {formatDurationSeconds(vo.duration_seconds)} ·{" "}
                    {formatBytes(vo.file_size_bytes)}
                  </p>
                </div>
                <div className="flex items-center gap-1">
                  {onSelectForPrompt && (
                    <button
                      type="button"
                      onClick={() => onSelectForPrompt(vo)}
                      className="rounded-full bg-accent px-2.5 py-1 text-[11px] font-medium text-accent-foreground"
                    >
                      Use VO
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => void handleDelete(vo.id)}
                    aria-label="Delete voiceover"
                    className="rounded-lg p-1.5 text-muted hover:text-red-400"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              {vo.access_url && (
                <audio controls src={vo.access_url} className="h-8 w-full" />
              )}
            </div>
          ))
        )}
      </div>
    </aside>
  );
}
