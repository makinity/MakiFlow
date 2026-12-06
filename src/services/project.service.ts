import type { AuthenticatedContext } from "@/lib/auth";
import { getAssetAccessUrl } from "@/lib/r2";
import {
  createProjectRepo,
  getProjectByIdRepo,
  listProjectsRepo,
  softDeleteProjectRepo,
  updateProjectRepo,
  type ListProjectsParams,
  type ProjectWithCoverRow,
} from "@/repositories/project.repository";

export interface ProjectCardDTO {
  id: string;
  created_by: string;
  title: string;
  client_tag: string | null;
  cover_asset_id: string | null;
  cover_url: string | null;
  cover_asset_type: "image" | "video" | "audio" | null;
  status: "active" | "archived";
  last_activity_at: string;
  created_at: string;
  updated_at: string;
}

async function mapProjectToDTO(row: ProjectWithCoverRow): Promise<ProjectCardDTO> {
  let coverUrl: string | null = null;
  if (row.cover_asset && !row.cover_asset.is_expired) {
    try {
      coverUrl = await getAssetAccessUrl(row.cover_asset.r2_key);
    } catch {
      coverUrl = null;
    }
  }

  return {
    id: row.id,
    created_by: row.created_by,
    title: row.title,
    client_tag: row.client_tag,
    cover_asset_id: row.cover_asset_id,
    cover_url: coverUrl,
    cover_asset_type: row.cover_asset?.asset_type ?? null,
    status: row.status,
    last_activity_at: row.last_activity_at,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

export async function listProjectsService(params: ListProjectsParams) {
  const { rows, total } = await listProjectsRepo(params);
  const items = await Promise.all(rows.map(mapProjectToDTO));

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

export async function getProjectService(
  id: string
): Promise<ProjectCardDTO | null> {
  const row = await getProjectByIdRepo(id);
  if (!row) return null;
  return mapProjectToDTO(row);
}

export async function createProjectService(
  ctx: AuthenticatedContext,
  input: { title: string; clientTag?: string | null }
) {
  return createProjectRepo({
    created_by: ctx.userId,
    title: input.title,
    client_tag: input.clientTag?.trim() || null,
  });
}

export async function updateProjectService(
  id: string,
  input: {
    title?: string;
    clientTag?: string | null;
    coverAssetId?: string | null;
    status?: "active" | "archived";
  }
) {
  const updates: {
    title?: string;
    client_tag?: string | null;
    cover_asset_id?: string | null;
    status?: "active" | "archived";
    last_activity_at: string;
  } = {
    last_activity_at: new Date().toISOString(),
  };

  if (input.title !== undefined) updates.title = input.title;
  if (input.clientTag !== undefined) {
    updates.client_tag = input.clientTag?.trim() || null;
  }
  if (input.coverAssetId !== undefined) updates.cover_asset_id = input.coverAssetId;
  if (input.status !== undefined) updates.status = input.status;

  return updateProjectRepo(id, updates);
}

export async function deleteProjectService(
  ctx: AuthenticatedContext,
  id: string
): Promise<{ ok: true } | { ok: false; reason: "not_found" | "forbidden" }> {
  const existing = await getProjectByIdRepo(id);
  if (!existing) {
    return { ok: false, reason: "not_found" };
  }

  if (ctx.profile.role !== "admin" && existing.created_by !== ctx.userId) {
    return { ok: false, reason: "forbidden" };
  }

  await softDeleteProjectRepo(id);
  return { ok: true };
}
