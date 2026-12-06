import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { MediaAsset, Project } from "@/types/database";

export interface ProjectWithCoverRow extends Project {
  cover_asset: Pick<
    MediaAsset,
    "id" | "r2_key" | "asset_type" | "is_expired" | "mime_type"
  > | null;
}

export interface ListProjectsParams {
  search?: string;
  clientTag?: string;
  status: "active" | "archived" | "all";
  sort: "last_activity_at" | "created_at" | "title";
  order: "asc" | "desc";
  page: number;
  limit: number;
}

export async function listProjectsRepo(params: ListProjectsParams): Promise<{
  rows: ProjectWithCoverRow[];
  total: number;
}> {
  const supabase = await createSupabaseServerClient();
  const from = (params.page - 1) * params.limit;
  const to = from + params.limit - 1;

  let query = supabase
    .from("projects")
    .select(
      `
      *,
      cover_asset:media_assets!fk_projects_cover_asset (
        id,
        r2_key,
        asset_type,
        is_expired,
        mime_type
      )
    `,
      { count: "exact" }
    )
    .is("deleted_at", null);

  if (params.status !== "all") {
    query = query.eq("status", params.status);
  }

  if (params.clientTag) {
    query = query.ilike("client_tag", `%${params.clientTag}%`);
  }

  if (params.search) {
    query = query.or(
      `title.ilike.%${params.search}%,client_tag.ilike.%${params.search}%`
    );
  }

  query = query
    .order(params.sort, { ascending: params.order === "asc" })
    .range(from, to);

  const { data, error, count } = await query;

  if (error) {
    throw new Error(`Failed to list projects: ${error.message}`);
  }

  return {
    rows: (data ?? []) as unknown as ProjectWithCoverRow[],
    total: count ?? 0,
  };
}

export async function getProjectByIdRepo(
  id: string
): Promise<ProjectWithCoverRow | null> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("projects")
    .select(
      `
      *,
      cover_asset:media_assets!fk_projects_cover_asset (
        id,
        r2_key,
        asset_type,
        is_expired,
        mime_type
      )
    `
    )
    .eq("id", id)
    .is("deleted_at", null)
    .maybeSingle();

  if (error) {
    throw new Error(`Failed to fetch project: ${error.message}`);
  }

  return (data as unknown as ProjectWithCoverRow | null) ?? null;
}

export async function createProjectRepo(input: {
  created_by: string;
  title: string;
  client_tag: string | null;
}): Promise<Project> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("projects")
    .insert({
      created_by: input.created_by,
      title: input.title,
      client_tag: input.client_tag,
    })
    .select("*")
    .single<Project>();

  if (error || !data) {
    throw new Error(`Failed to create project: ${error?.message}`);
  }

  return data;
}

export async function updateProjectRepo(
  id: string,
  updates: {
    title?: string;
    client_tag?: string | null;
    cover_asset_id?: string | null;
    status?: "active" | "archived";
    last_activity_at?: string;
  }
): Promise<Project | null> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("projects")
    .update(updates)
    .eq("id", id)
    .is("deleted_at", null)
    .select("*")
    .maybeSingle<Project>();

  if (error) {
    throw new Error(`Failed to update project: ${error.message}`);
  }

  return data;
}

export async function softDeleteProjectRepo(id: string): Promise<boolean> {
  const supabase = await createSupabaseServerClient();
  const { error, count } = await supabase
    .from("projects")
    .update({ deleted_at: new Date().toISOString() }, { count: "exact" })
    .eq("id", id)
    .is("deleted_at", null);

  if (error) {
    throw new Error(`Failed to delete project: ${error.message}`);
  }

  return (count ?? 0) > 0;
}
