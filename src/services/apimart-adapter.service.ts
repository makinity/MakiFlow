import type { AiModel } from "@/types/database";
import type {
  ParsedKieResult,
  UnifiedGenerationInputs,
} from "./kie-adapter.service";

export function isApimartConfigured(): boolean {
  return Boolean(process.env.APIMART_API_KEY?.trim());
}

export function buildApimartCreateTaskInput(
  model: AiModel,
  inputs: UnifiedGenerationInputs
): Record<string, unknown> {
  if (!isApimartConfigured()) {
    throw new Error(
      "APIMART_API_KEY is not configured yet. Add it to .env.local and Vercel Environment Variables when switching to Apimart."
    );
  }

  // Normalized payload ready to map to Apimart.ai's endpoint schema once API docs are provided
  return {
    model: model.kie_model_id,
    mode: inputs.mode,
    prompt: inputs.prompt,
    ...(inputs.aspectRatio ? { aspect_ratio: inputs.aspectRatio } : {}),
    ...(inputs.duration ? { duration: inputs.duration } : {}),
    ...(inputs.resolution ? { resolution: inputs.resolution } : {}),
    ...(inputs.startFrameUrl ? { start_frame_url: inputs.startFrameUrl } : {}),
    ...(inputs.endFrameUrl ? { end_frame_url: inputs.endFrameUrl } : {}),
    ...(inputs.sourceVideoUrl
      ? { source_video_url: inputs.sourceVideoUrl }
      : {}),
    ...(inputs.audioUrl ? { audio_url: inputs.audioUrl } : {}),
    ...(inputs.ingredientUrls.length > 0
      ? { reference_urls: inputs.ingredientUrls }
      : {}),
  };
}

export function parseApimartTaskPayload(payload: unknown): ParsedKieResult {
  const root = (payload ?? {}) as Record<string, unknown>;
  const statusRaw = String(root.status ?? root.state ?? "").toLowerCase();

  if (
    statusRaw === "completed" ||
    statusRaw === "succeeded" ||
    statusRaw === "success"
  ) {
    const resultUrl =
      typeof root.result_url === "string"
        ? root.result_url
        : typeof root.output_url === "string"
          ? root.output_url
          : null;

    return {
      status: "completed",
      resultUrl,
      creditsUsed:
        typeof root.credits_used === "number" ? root.credits_used : null,
      errorMessage: null,
    };
  }

  if (statusRaw === "failed" || statusRaw === "error") {
    return {
      status: "failed",
      resultUrl: null,
      creditsUsed: null,
      errorMessage:
        typeof root.error === "string"
          ? root.error
          : typeof root.message === "string"
            ? root.message
            : "Apimart generation failed.",
    };
  }

  return {
    status: "processing",
    resultUrl: null,
    creditsUsed: null,
    errorMessage: null,
  };
}
