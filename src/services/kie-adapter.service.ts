import type { AiModel, GenerationMode } from "@/types/database";

export interface UnifiedGenerationInputs {
  mode: GenerationMode;
  prompt: string;
  aspectRatio?: string;
  duration?: number;
  resolution?: string;
  soundEnabled?: boolean;
  startFrameUrl?: string | null;
  endFrameUrl?: string | null;
  sourceVideoUrl?: string | null;
  audioUrl?: string | null;
  ingredientUrls: string[];
}

export interface ParsedKieResult {
  status: "processing" | "completed" | "failed";
  resultUrl: string | null;
  creditsUsed: number | null;
  errorMessage: string | null;
}

export function buildKieCreateTaskInput(
  model: AiModel,
  inputs: UnifiedGenerationInputs
): Record<string, unknown> {
  const kieId = model.kie_model_id.toLowerCase();

  // 1. Talking Avatar / Portrait + MP3 VO models
  if (
    kieId.includes("avatar") ||
    kieId.includes("infinitetalk")
  ) {
    return {
      ...(inputs.prompt ? { prompt: inputs.prompt } : {}),
      ...(inputs.startFrameUrl ? { image_url: inputs.startFrameUrl } : {}),
      ...(inputs.audioUrl ? { audio_url: inputs.audioUrl } : {}),
      ...(inputs.resolution ? { resolution: inputs.resolution } : {}),
    };
  }

  // 2. Video + MP3 VO Lip-Sync Dubbing models
  if (kieId.includes("lipsync")) {
    return {
      ...(inputs.sourceVideoUrl ? { video_url: inputs.sourceVideoUrl } : {}),
      ...(inputs.audioUrl ? { audio_url: inputs.audioUrl } : {}),
      ...(inputs.prompt ? { prompt: inputs.prompt } : {}),
    };
  }

  // 3. ByteDance Seedance 2.5 (multimodal reference_audio_urls + reference_image_urls OR frame-to-frame)
  if (kieId.includes("seedance")) {
    const hasAudioOrRefs =
      Boolean(inputs.audioUrl) || inputs.ingredientUrls.length > 0;

    if (hasAudioOrRefs) {
      const refImages = [
        ...(inputs.startFrameUrl ? [inputs.startFrameUrl] : []),
        ...(inputs.endFrameUrl ? [inputs.endFrameUrl] : []),
        ...inputs.ingredientUrls,
      ].slice(0, 9);

      return {
        prompt: inputs.prompt,
        aspect_ratio: inputs.aspectRatio ?? "9:16",
        ...(inputs.duration ? { duration: inputs.duration } : {}),
        ...(inputs.resolution ? { resolution: inputs.resolution } : {}),
        ...(refImages.length > 0 ? { reference_image_urls: refImages } : {}),
        ...(inputs.audioUrl ? { reference_audio_urls: [inputs.audioUrl] } : {}),
        generate_audio: inputs.audioUrl ? true : Boolean(inputs.soundEnabled),
      };
    }

    return {
      prompt: inputs.prompt,
      aspect_ratio: inputs.aspectRatio ?? "9:16",
      ...(inputs.duration ? { duration: inputs.duration } : {}),
      ...(inputs.resolution ? { resolution: inputs.resolution } : {}),
      ...(inputs.startFrameUrl ? { first_frame_url: inputs.startFrameUrl } : {}),
      ...(inputs.endFrameUrl ? { last_frame_url: inputs.endFrameUrl } : {}),
      ...(inputs.soundEnabled !== undefined
        ? { generate_audio: inputs.soundEnabled }
        : {}),
    };
  }

  // 4. Google Gemini Omni 1.1 / 1.2 Flash (strictly separates frame slots vs reference image_urls)
  if (kieId.includes("gemini-omni")) {
    const durationValue = inputs.duration
      ? kieId.includes("1-1")
        ? String(inputs.duration)
        : inputs.duration
      : undefined;

    const base: Record<string, unknown> = {
      prompt: inputs.prompt,
      aspect_ratio: inputs.aspectRatio ?? "9:16",
      ...(durationValue !== undefined ? { duration: durationValue } : {}),
      ...(inputs.resolution ? { resolution: inputs.resolution } : {}),
      ...(inputs.soundEnabled !== undefined
        ? { generate_audio: inputs.soundEnabled }
        : {}),
    };

    if (inputs.startFrameUrl) {
      return {
        ...base,
        first_frame_url: inputs.startFrameUrl,
        ...(inputs.endFrameUrl ? { last_frame_url: inputs.endFrameUrl } : {}),
      };
    }

    if (inputs.ingredientUrls.length > 0) {
      return {
        ...base,
        image_urls: inputs.ingredientUrls.slice(0, 6),
      };
    }

    return base;
  }

  // 5. Google Veo models
  if (kieId.includes("veo")) {
    const imageUrls: string[] = [];
    if (inputs.startFrameUrl) imageUrls.push(inputs.startFrameUrl);
    if (inputs.endFrameUrl) imageUrls.push(inputs.endFrameUrl);
    if (imageUrls.length === 0 && inputs.ingredientUrls.length > 0) {
      imageUrls.push(...inputs.ingredientUrls);
    }

    return {
      prompt: inputs.prompt,
      aspect_ratio: inputs.aspectRatio ?? "9:16",
      ...(imageUrls.length > 0 ? { imageUrls } : {}),
      ...(inputs.soundEnabled !== undefined
        ? { generate_audio: inputs.soundEnabled }
        : {}),
    };
  }

  // 6. Kling Video (Start / End Frame / 3.0)
  if (kieId.includes("kling")) {
    return {
      prompt: inputs.prompt,
      aspect_ratio: inputs.aspectRatio ?? "9:16",
      ...(inputs.duration ? { duration: String(inputs.duration) } : {}),
      ...(inputs.resolution ? { resolution: inputs.resolution } : {}),
      ...(inputs.startFrameUrl ? { image_url: inputs.startFrameUrl } : {}),
      ...(inputs.endFrameUrl ? { tail_image_url: inputs.endFrameUrl } : {}),
    };
  }

  // 7. Grok Imagine Video 1.5 (supports text, start frame, and up to 7 reference image_urls)
  if (kieId.includes("grok-imagine")) {
    const refs = [
      ...(inputs.startFrameUrl ? [inputs.startFrameUrl] : []),
      ...inputs.ingredientUrls,
    ].slice(0, 7);

    return {
      prompt: inputs.prompt,
      aspect_ratio: inputs.aspectRatio ?? "9:16",
      ...(inputs.duration ? { duration: inputs.duration } : {}),
      ...(inputs.resolution ? { resolution: inputs.resolution } : {}),
      ...(refs.length > 0 ? { image_urls: refs } : {}),
    };
  }

  // 8. Alibaba Wan 3.0 (supports 2-30s, 480P/720P/1080P, start frame & references)
  if (kieId.includes("wan/")) {
    return {
      prompt: inputs.prompt,
      aspect_ratio: inputs.aspectRatio ?? "9:16",
      ...(inputs.duration ? { duration: inputs.duration } : {}),
      ...(inputs.resolution ? { resolution: inputs.resolution } : {}),
      ...(inputs.startFrameUrl ? { image_url: inputs.startFrameUrl } : {}),
      ...(inputs.ingredientUrls.length > 0
        ? { image_urls: inputs.ingredientUrls }
        : {}),
    };
  }

  // 9. Sora / Hailuo video models
  if (kieId.includes("sora") || kieId.includes("hailuo")) {
    return {
      prompt: inputs.prompt,
      aspect_ratio: inputs.aspectRatio ?? "9:16",
      ...(inputs.duration ? { duration: inputs.duration } : {}),
      ...(inputs.resolution ? { resolution: inputs.resolution } : {}),
      ...(inputs.startFrameUrl ? { image_url: inputs.startFrameUrl } : {}),
    };
  }

  // 8. Flux-2 Image models
  if (kieId.includes("flux-2")) {
    return {
      prompt: inputs.prompt,
      aspect_ratio: inputs.aspectRatio ?? "9:16",
      ...(inputs.resolution ? { resolution: inputs.resolution } : {}),
      ...(inputs.ingredientUrls.length > 0
        ? { input_urls: inputs.ingredientUrls }
        : {}),
    };
  }

  // 9. Image generation models (Nano Banana 2 / Pro, Seedream, Imagen 4, GPT Image 1)
  return {
    prompt: inputs.prompt,
    aspect_ratio: inputs.aspectRatio ?? "9:16",
    ...(inputs.resolution ? { resolution: inputs.resolution } : {}),
    ...(inputs.ingredientUrls.length > 0
      ? { image_input: inputs.ingredientUrls }
      : {}),
    output_format: "png",
  };
}

function extractFirstUrl(parsed: Record<string, unknown>): string | null {
  const resultUrls = parsed.resultUrls;
  if (Array.isArray(resultUrls) && typeof resultUrls[0] === "string") {
    return resultUrls[0];
  }

  for (const key of ["videoUrl", "imageUrl", "url", "output_url"]) {
    if (typeof parsed[key] === "string" && parsed[key].length > 0) {
      return parsed[key] as string;
    }
  }

  return null;
}

export function parseKieTaskPayload(raw: unknown): ParsedKieResult {
  const root = (raw && typeof raw === "object" ? raw : {}) as Record<
    string,
    unknown
  >;
  const data = (
    root.data && typeof root.data === "object" ? root.data : root
  ) as Record<string, unknown>;

  const rawState = String(data.state ?? data.status ?? "").toLowerCase();
  const creditsUsed =
    typeof data.creditsUsed === "number"
      ? data.creditsUsed
      : typeof data.costCredits === "number"
        ? data.costCredits
        : null;

  if (rawState === "fail" || rawState === "failed" || rawState === "error") {
    const errorMessage =
      (typeof data.failMsg === "string" && data.failMsg) ||
      (typeof root.msg === "string" && root.msg) ||
      "Kie.ai task failed.";
    return {
      status: "failed",
      resultUrl: null,
      creditsUsed,
      errorMessage,
    };
  }

  if (
    rawState === "success" ||
    rawState === "completed" ||
    rawState === "succeed"
  ) {
    let resultUrl: string | null = extractFirstUrl(data);

    if (!resultUrl && typeof data.resultJson === "string" && data.resultJson) {
      try {
        const parsedJson = JSON.parse(data.resultJson) as Record<
          string,
          unknown
        >;
        resultUrl = extractFirstUrl(parsedJson);
      } catch {
        // Ignore malformed JSON string
      }
    } else if (
      !resultUrl &&
      data.resultJson &&
      typeof data.resultJson === "object"
    ) {
      resultUrl = extractFirstUrl(data.resultJson as Record<string, unknown>);
    }

    if (!resultUrl) {
      return {
        status: "failed",
        resultUrl: null,
        creditsUsed,
        errorMessage: "Kie.ai completed task without returning an output URL.",
      };
    }

    return {
      status: "completed",
      resultUrl,
      creditsUsed,
      errorMessage: null,
    };
  }

  return {
    status: "processing",
    resultUrl: null,
    creditsUsed,
    errorMessage: null,
  };
}
