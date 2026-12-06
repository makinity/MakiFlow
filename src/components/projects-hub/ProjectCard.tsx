"use client";

import { Check, Film, Pencil, Trash2, X } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import type { ProjectCardDTO } from "@/services/project.service";
import { formatProjectTimestamp } from "@/utils/formatters";

interface ProjectCardProps {
  project: ProjectCardDTO;
  onRename: (id: string, nextTitle: string) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}

export function ProjectCard({ project, onRename, onDelete }: ProjectCardProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [draftTitle, setDraftTitle] = useState(project.title);
  const [isBusy, setIsBusy] = useState(false);

  const handleSaveRename = async () => {
    const trimmed = draftTitle.trim();
    if (!trimmed || trimmed === project.title) {
      setDraftTitle(project.title);
      setIsEditing(false);
      return;
    }
    setIsBusy(true);
    try {
      await onRename(project.id, trimmed);
      setIsEditing(false);
    } finally {
      setIsBusy(false);
    }
  };

  const handleDelete = async () => {
    if (!window.confirm(`Delete "${project.title}"?`)) return;
    setIsBusy(true);
    try {
      await onDelete(project.id);
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <div className="group flex flex-col">
      <Link
        href={`/projects/${project.id}`}
        className="relative aspect-video w-full overflow-hidden rounded-2xl border border-border bg-surface transition duration-200 hover:border-foreground/30 hover:shadow-xl"
      >
        {project.cover_url ? (
          project.cover_asset_type === "video" ? (
            <video
              src={project.cover_url}
              muted
              playsInline
              preload="metadata"
              className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.02]"
            />
          ) : (
            <img
              src={project.cover_url}
              alt={project.title}
              className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.02]"
            />
          )
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-gradient-to-br from-surface via-surface-elevated to-background text-muted">
            <Film className="h-7 w-7 opacity-50" />
            <span className="text-xs opacity-70">Empty project</span>
          </div>
        )}

        {project.client_tag && (
          <span className="absolute top-3 left-3 rounded-full bg-black/65 px-2.5 py-1 text-[11px] font-medium text-white backdrop-blur-md">
            {project.client_tag}
          </span>
        )}
      </Link>

      <div className="mt-2.5 flex items-center justify-between gap-2 px-0.5">
        {isEditing ? (
          <div className="flex flex-1 items-center gap-1.5">
            <input
              type="text"
              value={draftTitle}
              onChange={(e) => setDraftTitle(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") void handleSaveRename();
                if (e.key === "Escape") {
                  setDraftTitle(project.title);
                  setIsEditing(false);
                }
              }}
              autoFocus
              disabled={isBusy}
              className="w-full rounded-lg border border-border bg-surface px-2.5 py-1 text-xs outline-none focus:border-foreground/50"
            />
            <button
              type="button"
              onClick={() => void handleSaveRename()}
              disabled={isBusy}
              aria-label="Save title"
              className="rounded-lg p-1 text-foreground hover:bg-surface-elevated"
            >
              <Check className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                setDraftTitle(project.title);
                setIsEditing(false);
              }}
              aria-label="Cancel rename"
              className="rounded-lg p-1 text-muted hover:bg-surface-elevated"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        ) : (
          <>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <Link
                  href={`/projects/${project.id}`}
                  className="truncate text-sm font-medium text-foreground hover:underline"
                >
                  {project.title}
                </Link>
                <button
                  type="button"
                  onClick={() => setIsEditing(true)}
                  title="Rename project"
                  aria-label="Rename project"
                  className="opacity-0 transition group-hover:opacity-100 rounded p-1 text-muted hover:bg-surface-elevated hover:text-foreground"
                >
                  <Pencil className="h-3 w-3" />
                </button>
              </div>
              <p className="text-xs text-muted">
                {formatProjectTimestamp(project.last_activity_at)}
              </p>
            </div>

            <button
              type="button"
              onClick={() => void handleDelete()}
              disabled={isBusy}
              title="Delete project"
              aria-label="Delete project"
              className="opacity-0 transition group-hover:opacity-100 rounded-lg p-1.5 text-muted hover:bg-red-500/10 hover:text-red-400"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </>
        )}
      </div>
    </div>
  );
}
