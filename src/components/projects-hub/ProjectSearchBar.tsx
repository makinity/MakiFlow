"use client";

import { ArrowDownUp, Search } from "lucide-react";

export type ProjectSortField = "last_activity_at" | "created_at" | "title";

interface ProjectSearchBarProps {
  search: string;
  onSearchChange: (val: string) => void;
  sort: ProjectSortField;
  onSortChange: (val: ProjectSortField) => void;
}

export function ProjectSearchBar({
  search,
  onSearchChange,
  sort,
  onSortChange,
}: ProjectSearchBarProps) {
  return (
    <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="relative w-full sm:max-w-xs">
        <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted" />
        <input
          type="search"
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="Search project or client tag..."
          className="w-full rounded-full border border-border bg-surface py-2 pr-4 pl-9 text-sm outline-none transition placeholder:text-muted focus:border-foreground/40"
        />
      </div>

      <div className="flex items-center gap-2 self-end sm:self-auto">
        <ArrowDownUp className="h-3.5 w-3.5 text-muted" />
        <select
          value={sort}
          onChange={(e) => onSortChange(e.target.value as ProjectSortField)}
          aria-label="Sort projects"
          className="rounded-full border border-border bg-surface px-3.5 py-1.5 text-xs font-medium text-foreground outline-none transition hover:bg-surface-elevated"
        >
          <option value="last_activity_at">Last modified</option>
          <option value="created_at">Newest created</option>
          <option value="title">Alphabetical</option>
        </select>
      </div>
    </div>
  );
}
