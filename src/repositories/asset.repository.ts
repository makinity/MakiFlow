import { createSupabaseServerClient } from "@/lib/supabase/server";
import type {
  AssetType,
  MediaAsset,
  SourceType,
  StoragePrefix,
} from "@/types/database";

export async function listAssetsByProjectRepo(params: {
  projectId: string;
  sourceTypes?: SourceType[];
  assetTypes?: AssetType[];
}): Promise<MediaAsset[]> {
  const supabase = await createSupabaseServerClient();
  let query = supabase
    .from("media_assets")
    .select("*")
    .eq("project_id", params.projectId)
    .order("created_at", { ascending: false });

  if (params.sourceTypes && params.sourceTypes.length > 0) {
    query = query.in("source_type", params.sourceTypes);
  }

  if (params.assetTypes && params.assetTypes.length > 0) {
    query = query.in("asset_type", params.assetTypes);
  }

  const { data, error } = await query;
  if (error) {
    throw new Error(`Failed to list media assets: ${error.message}`);
  }

  return (data ?? []) as MediaAsset[];
}

export async function getAssetByIdRepo(id: string): Promise<MediaAsset | null> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("media_assets")
    .select("*")
    .eq("id", id)
    .maybeSingle<MediaAsset>();

  if (error) {
    throw new Error(`Failed to fetch media asset: ${error.message}`);
  }

  return data;
}

export async function createAssetRepo(input: {
  project_id: string;
  uploaded_by: string;
  r2_key: string;
  storage_prefix: StoragePrefix;
  asset_type: AssetType;
  source_type: SourceType;
  file_name: string;
  mime_type: string;
  file_size_bytes: number;
  duration_seconds: number | null;
  width: number | null;
  height: number | null;
  is_pinned: boolean;
  expires_at: string | null;
}): Promise<MediaAsset> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("media_assets")
    .insert(input)
    .select("*")
    .single<MediaAsset>();

  if (error || !data) {
    throw new Error(`Failed to save media asset: ${error?.message}`);
  }

  return data;
}

export async function updateAssetPinRepo(
  id: string,
  updates: {
    r2_key: string;
    storage_prefix: StoragePrefix;
    is_pinned: boolean;
    expires_at: string | null;
  }
): Promise<MediaAsset | null> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("media_assets")
    .update(updates)
    .eq("id", id)
    .select("*")
    .maybeSingle<MediaAsset>();

  if (error) {
    throw new Error(`Failed to update asset pin state: ${error.message}`);
  }

  return data;
}

export async function deleteAssetByIdRepo(id: string): Promise<void> {
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.from("media_assets").delete().eq("id", id);

  if (error) {
    throw new Error(`Failed to delete media asset: ${error.message}`);
  }
}
