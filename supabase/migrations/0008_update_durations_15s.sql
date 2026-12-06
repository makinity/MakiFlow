-- Update duration limits to match actual Kie.ai model limits (Omni 1.2 & Kling 3.0 up to 15s, Seedance 2.5 up to 30s)

update public.ai_models
set
  allowed_durations = '[3,4,5,6,7,8,9,10,11,12,13,14,15]'::jsonb,
  default_params = jsonb_set(
    jsonb_set(default_params, '{allowed_resolutions}', '["360p","720p","1080p","4k"]'::jsonb),
    '{max_duration}',
    '15'::jsonb
  )
where slug = 'gemini-omni-flash-1-2';

update public.ai_models
set
  allowed_durations = '[3,5,8,10,15]'::jsonb,
  default_params = jsonb_set(default_params, '{max_duration}', '15'::jsonb)
where slug = 'kling-3-0-video';

update public.ai_models
set
  allowed_durations = '[5,8,10,15,20,30]'::jsonb
where slug = 'seedance-2-5';
