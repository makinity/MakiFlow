-- Add Grok Imagine Video 1.5 and upgrade Wan 3.0 (2-30s, 480P/720P/1080P, Ingredients support)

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
values
  (
    'grok-imagine-video-1-5',
    'Grok Imagine Video 1.5',
    'xAI / Kie',
    'video',
    'grok-imagine-video-1.5-preview',
    true,
    false,
    true,
    false,
    null,
    '["16:9","9:16","1:1","4:3","3:4"]'::jsonb,
    '[3,5,6,8,10,15]'::jsonb,
    '{"duration_mode":"range","min_duration":1,"max_duration":15,"default_duration":6,"default_aspect_ratio":"9:16","allowed_resolutions":["480p","720p"],"default_resolution":"720p","max_ingredients":7}'::jsonb,
    true,
    35
  ),
  (
    'wan-3-0-video',
    'Wan 3.0',
    'Alibaba',
    'video',
    'wan/3-0-video',
    true,
    false,
    true,
    false,
    null,
    '["16:9","9:16","1:1","4:3","3:4"]'::jsonb,
    '[3,5,8,10,15,20,30]'::jsonb,
    '{"duration_mode":"range","min_duration":2,"max_duration":30,"default_duration":5,"default_aspect_ratio":"9:16","allowed_resolutions":["480P","720P","1080P"],"default_resolution":"720P","max_ingredients":4}'::jsonb,
    true,
    36
  )
on conflict (slug) do update set
  display_name = excluded.display_name,
  provider = excluded.provider,
  kie_model_id = excluded.kie_model_id,
  supports_start_frame = excluded.supports_start_frame,
  supports_ingredients = excluded.supports_ingredients,
  allowed_aspect_ratios = excluded.allowed_aspect_ratios,
  allowed_durations = excluded.allowed_durations,
  default_params = excluded.default_params,
  is_enabled = true,
  sort_order = excluded.sort_order;
