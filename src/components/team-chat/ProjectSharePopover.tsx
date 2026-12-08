"use client";

import { useState } from "react";
import { Film, FolderKanban, Search, Send, X } from "lucide-react";
import type { ProjectCardDTO } from "@/services/project.service";

interface ProjectSharePopoverProps {
  projects: ProjectCardDTO[];
  currentProjectId?: string | null;
  onSelectProject: (project: ProjectCardDTO) => void;
  onClose: () => void;
}

export function ProjectSharePopover({
  projects,
  currentProjectId,
  onSelectProject,
  onClose,
}: ProjectSharePopoverProps) {
  const [search, setSearch] = useState("");

  const currentProject = currentProjectId
    ? projects.find((p) => p.id === currentProjectId) ?? null
    : null;

  const filtered = projects.filter((p) => {
    if (!search.trim()) return true;
    const q = search.trim().toLowerCase();
    return (
      p.title.toLowerCase().includes(q) ||
      (p.client_tag ?? "").toLowerCase().includes(q)
    );
  });

  return (
    <div className="absolute bottom-full left-0 z-50 mb-2 w-80 overflow-hidden rounded-2xl border border-[var(--border-strong)] bg-surface shadow-2xl sm:w-96">
      <div className="flex items-center justify-between border-b border-border px-3 py-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold">
          <FolderKanban className="h-3.5 w-3.5 text-accent" />
          Share Project to Chat
        </span>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close project picker"
          className="rounded-full p-1 text-muted hover:bg-surface-elevated hover:text-foreground"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="border-b border-border p-2">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Find a project to share..."
            autoFocus
            className="w-full rounded-xl border border-border bg-surface-elevated py-1.5 pr-3 pl-8 text-xs outline-none placeholder:text-muted focus:border-accent/60"
          />
        </div>
      </div>

      <div className="max-h-64 overflow-y-auto p-2 space-y-1.5">
        {currentProject && !search.trim() && (
          <button
            type="button"
            onClick={() => onSelectProject(currentProject)}
            className="flex w-full items-center justify-between gap-2.5 rounded-xl border border-accent/40 bg-accent/10 p-2 text-left transition hover:bg-accent/20"
          >
            <div className="flex min-w-0 items-center gap-2.5">
              <div className="flex h-9 w-12 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-surface-elevated">
                {currentProject.cover_url ? (
                  <img
                    src={currentProject.cover_url}
                    alt={currentProject.title}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <Film className="h-4 w-4 text-accent" />
                )}
              </div>
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold text-foreground">
                  {currentProject.title}
                </p>
                <p className="text-[10px] font-medium text-accent">
                  Current open studio
                </p>
              </div>
            </div>
            <Send className="h-3.5 w-3.5 shrink-0 text-accent" />
          </button>
        )}

        {filtered.length === 0 ? (
          <p className="py-8 text-center text-xs text-muted">
            No matching projects.
          </p>
        ) : (
          filtered.map((proj) => (
            <button
              key={proj.id}
              type="button"
              onClick={() => onSelectProject(proj)}
              className="flex w-full items-center justify-between gap-2.5 rounded-xl border border-border bg-surface-elevated/60 p-2 text-left transition hover:border-foreground/30 hover:bg-surface-elevated"
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <div className="flex h-9 w-12 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-black/30">
                  {proj.cover_url ? (
                    <img
                      src={proj.cover_url}
                      alt={proj.title}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <Film className="h-4 w-4 text-muted" />
                  )}
                </div>
                <div className="min-w-0">
                  <p className="truncate text-xs font-medium text-foreground">
                    {proj.title}
                  </p>
                  <p className="truncate text-[10px] text-muted">
                    {proj.client_tag || "Studio project"}
                  </p>
                </div>
              </div>
              <span className="shrink-0 rounded-full bg-surface px-2 py-0.5 text-[10px] font-medium text-muted">
                Share
              </span>
            </button>
          ))
        )}
      </div>
    </div>
  );
}
