export type UserRole = "admin" | "editor";

export type ProjectStatus = "active" | "archived";

export type ModelCategory = "image" | "video" | "lip_sync";

export type DurationMode = "none" | "fixed_buckets" | "range" | "matches_audio";

export type StoragePrefix = "generations" | "pinned" | "trash";

export type AssetType = "image" | "video" | "audio";

export type SourceType =
  | "upload_ingredient"
  | "upload_vo"
  | "extracted_frame"
  | "ai_generated";

export type GenerationMode =
  | "create_image"
  | "frames_to_video"
  | "ingredients"
  | "voiceover_sync";

export type GenerationStatus =
  | "queued"
  | "processing"
  | "completed"
  | "failed";

export interface Profile {
  id: string;
  email: string;
  full_name: string | null;
  avatar_url: string | null;
  role: UserRole;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface Project {
  id: string;
  created_by: string;
  title: string;
  client_tag: string | null;
  cover_asset_id: string | null;
  status: ProjectStatus;
  last_activity_at: string;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

export interface ModelDefaultParams {
  duration_mode?: DurationMode;
  min_duration?: number;
  max_duration?: number;
  default_duration?: number;
  default_aspect_ratio?: string;
  allowed_resolutions?: string[];
  default_resolution?: string;
  max_batch_size?: number;
  max_ingredients?: number;
  supports_sound?: boolean;
  audio_required?: boolean;
  [key: string]: unknown;
}

export interface AiModel {
  id: string;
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
  created_at: string;
  updated_at: string;
}

export interface MediaAsset {
  id: string;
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
  is_expired: boolean;
  created_at: string;
}

export interface Generation {
  id: string;
  project_id: string;
  user_id: string;
  model_id: string;
  batch_id: string | null;
  mode: GenerationMode;
  prompt: string;
  params: Record<string, unknown>;
  start_frame_asset_id: string | null;
  end_frame_asset_id: string | null;
  source_video_asset_id: string | null;
  audio_asset_id: string | null;
  output_asset_id: string | null;
  kie_task_id: string | null;
  status: GenerationStatus;
  credits_used: number | null;
  error_message: string | null;
  created_at: string;
  completed_at: string | null;
  deleted_at: string | null;
  purge_after: string | null;
}

export interface GenerationIngredient {
  id: string;
  generation_id: string;
  asset_id: string;
  sort_order: number;
}

export type ChatChannelKind = "team" | "dm";

export type ChatMessageType = "text" | "project" | "giphy" | "call_log";

export type ChatCallType = "audio" | "video";

export type ChatCallStatus =
  | "ringing"
  | "active"
  | "ended"
  | "missed"
  | "declined";

export interface GiphyMediaPayload {
  id: string;
  type: "gif" | "sticker";
  title: string;
  preview_url: string;
  media_url: string;
  width?: number | null;
  height?: number | null;
}

export interface ChatChannel {
  id: string;
  kind: ChatChannelKind;
  slug: string | null;
  dm_key: string | null;
  name: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface ChatCall {
  id: string;
  channel_id: string;
  initiator_id: string;
  call_type: ChatCallType;
  room_name: string;
  status: ChatCallStatus;
  active_participant_ids: string[];
  started_at: string | null;
  ended_at: string | null;
  created_at: string;
}

export interface ChatMessage {
  id: string;
  channel_id: string;
  sender_id: string;
  message_type: ChatMessageType;
  body: string | null;
  project_id: string | null;
  giphy_data: GiphyMediaPayload | null;
  call_id: string | null;
  created_at: string;
  deleted_at: string | null;
}
