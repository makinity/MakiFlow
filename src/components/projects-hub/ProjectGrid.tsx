"use client";

import { FolderPlus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import type { ProjectCardDTO } from "@/services/project.service";
import { NewProjectButton } from "./NewProjectButton";
import { ProjectCard } from "./ProjectCard";
import { ProjectSearchBar, type ProjectSortField } from "./ProjectSearchBar";

interface ProjectGridProps {
  initialProjects: ProjectCardDTO[];
}

export function ProjectGrid({ initialProjects }: ProjectGridProps) {
  const router = useRouter();
  const [projects, setProjects] = useState<ProjectCardDTO[]>(initialProjects);
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<ProjectSortField>("last_activity_at");
  const [isLoading, setIsLoading] = useState(false);
  const isFirstMountRef = useRef(true);

  const fetchProjects = useCallback(
    async (query: string, sortField: ProjectSortField) => {
      setIsLoading(true);
      try {
        const order = sortField === "title" ? "asc" : "desc";
        const sp = new URLSearchParams({
          sort: sortField,
          order,
          limit: "36",
          ...(query.trim() ? { search: query.trim() } : {}),
        });
        const res = await fetch(`/api/projects?${sp.toString()}`);
        if (!res.ok) return;
        const json = (await res.json()) as {
          success: boolean;
          data: ProjectCardDTO[];
        };
        if (json.success) {
          setProjects(json.data);
        }
      } finally {
        setIsLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    if (isFirstMountRef.current) {
      isFirstMountRef.current = false;
      return;
    }
    const timer = setTimeout(() => {
      void fetchProjects(search, sort);
    }, 220);
    return () => clearTimeout(timer);
  }, [search, sort, fetchProjects]);

  const handleCreate = async (input: {
    title: string;
    clientTag: string | null;
  }) => {
    const res = await fetch("/api/projects", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    });
    const json = (await res.json()) as {
      success: boolean;
      message?: string;
      data?: { id: string };
    };

    if (!res.ok || !json.success || !json.data) {
      throw new Error(json.message || "Failed to create project.");
    }

    router.push(`/projects/${json.data.id}`);
  };

  const handleRename = async (id: string, nextTitle: string) => {
    const res = await fetch(`/api/projects/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: nextTitle }),
    });
    if (!res.ok) return;

    setProjects((prev) =>
      prev.map((p) => (p.id === id ? { ...p, title: nextTitle } : p))
    );
  };

  const handleDelete = async (id: string) => {
    const res = await fetch(`/api/projects/${id}`, { method: "DELETE" });
    if (!res.ok) return;
    setProjects((prev) => prev.filter((p) => p.id !== id));
  };

  return (
    <div className="mx-auto max-w-7xl px-4 pt-6 pb-28 sm:px-6">
      <ProjectSearchBar
        search={search}
        onSearchChange={setSearch}
        sort={sort}
        onSortChange={setSort}
      />

      {isLoading && projects.length === 0 ? (
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div key={idx} className="space-y-2.5">
              <div className="aspect-video w-full animate-pulse rounded-2xl bg-surface-elevated" />
              <div className="h-4 w-1/2 animate-pulse rounded bg-surface-elevated" />
            </div>
          ))}
        </div>
      ) : projects.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-3xl border border-dashed border-border bg-surface/50 px-6 py-20 text-center">
          <FolderPlus className="h-10 w-10 text-muted opacity-60" />
          <h2 className="mt-4 text-base font-medium">No projects found</h2>
          <p className="mt-1 max-w-sm text-xs text-muted">
            {search.trim()
              ? "Try clearing your search or client tag filter."
              : "Click + New project below to start your first Flow workspace."}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-x-5 gap-y-7 sm:grid-cols-2 lg:grid-cols-3">
          {projects.map((project) => (
            <ProjectCard
              key={project.id}
              project={project}
              onRename={handleRename}
              onDelete={handleDelete}
            />
          ))}
        </div>
      )}

      <NewProjectButton onCreate={handleCreate} />
    </div>
  );
}
