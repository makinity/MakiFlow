-- Add Gemini Omni 1.2 Flash as the top video/ingredients model on Kie.ai

insert into public.ai_models (
  slug,
  display_name,
  provider,
  category,
  kie_model_id,
  supports_start_frame,
  supports_end_frame,
  supports_ingredients,
  supports_audio_vo,
  max_audio_seconds,
  allowed_aspect_ratios,
  allowed_durations,
  default_params,
  is_enabled,
  sort_order
)
values (
  'gemini-omni-flash-1-2',
  'Gemini Omni 1.2 Flash',
  'Google / Kie',
  'video',
  'google/gemini-omni-flash-1-2',
  true,
  true,
  true,
  false,
  null,
  '["16:9","9:16","1:1"]'::jsonb,
  '[3,5,8,10]'::jsonb,
  '{"duration_mode":"fixed_buckets","default_duration":5,"default_aspect_ratio":"9:16","allowed_resolutions":["720p","1080p","4k"],"default_resolution":"720p","supports_sound":true,"max_ingredients":6}'::jsonb,
  true,
  25
)
on conflict (slug) do update set
  display_name = excluded.display_name,
  kie_model_id = excluded.kie_model_id,
  supports_start_frame = excluded.supports_start_frame,
  supports_end_frame = excluded.supports_end_frame,
  supports_ingredients = excluded.supports_ingredients,
  allowed_aspect_ratios = excluded.allowed_aspect_ratios,
  allowed_durations = excluded.allowed_durations,
  default_params = excluded.default_params,
  is_enabled = true,
  sort_order = excluded.sort_order;
