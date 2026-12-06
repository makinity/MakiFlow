import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { AiModel, ModelCategory, ModelDefaultParams } from "@/types/database";

export async function listEnabledModelsRepo(): Promise<AiModel[]> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("ai_models")
    .select("*")
    .eq("is_enabled", true)
    .order("sort_order", { ascending: true });

  if (error) {
    throw new Error(`Failed to list AI models: ${error.message}`);
  }

  return (data ?? []) as AiModel[];
}

export async function listAllModelsRepo(): Promise<AiModel[]> {
  const admin = createSupabaseAdminClient();
  const { data, error } = await admin
    .from("ai_models")
    .select("*")
    .order("sort_order", { ascending: true });

  if (error) {
    throw new Error(`Failed to list all AI models: ${error.message}`);
  }

  return (data ?? []) as AiModel[];
}

export async function getModelByIdRepo(id: string): Promise<AiModel | null> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("ai_models")
    .select("*")
    .eq("id", id)
    .maybeSingle<AiModel>();

  if (error) {
    throw new Error(`Failed to fetch AI model: ${error.message}`);
  }

  return data;
}

export async function createModelRepo(input: {
  slug: string;
  display_name: string;
  provider: string;
  category: ModelCategory;
  kie_model_id: string;
  supports_start_frame: boolean;
  supports_end_frame: boolean;
  supports_ingredients: boolean;
  supports_audio_vo: boolean;
  max_audio_seconds: number | null;
  allowed_aspect_ratios: string[];
  allowed_durations: number[];
  default_params: ModelDefaultParams;
  is_enabled: boolean;
  sort_order: number;
}): Promise<AiModel> {
  const admin = createSupabaseAdminClient();
  const { data, error } = await admin
    .from("ai_models")
    .insert(input)
    .select("*")
    .single<AiModel>();

  if (error || !data) {
    throw new Error(`Failed to create AI model: ${error?.message}`);
  }

  return data;
}

export async function updateModelRepo(
  id: string,
  updates: Partial<{
    display_name: string;
    provider: string;
    kie_model_id: string;
    supports_start_frame: boolean;
    supports_end_frame: boolean;
    supports_ingredients: boolean;
    supports_audio_vo: boolean;
    max_audio_seconds: number | null;
    allowed_aspect_ratios: string[];
    allowed_durations: number[];
    default_params: ModelDefaultParams;
    is_enabled: boolean;
    sort_order: number;
  }>
): Promise<AiModel | null> {
  const admin = createSupabaseAdminClient();
  const { data, error } = await admin
    .from("ai_models")
    .update(updates)
    .eq("id", id)
    .select("*")
    .maybeSingle<AiModel>();

  if (error) {
    throw new Error(`Failed to update AI model: ${error.message}`);
  }

  return data;
}
