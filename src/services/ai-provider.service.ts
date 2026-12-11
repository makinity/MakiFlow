import type { AiModel } from "@/types/database";
import {
  buildApimartCreateTaskInput,
  parseApimartTaskPayload,
} from "./apimart-adapter.service";
import {
  buildKieCreateTaskInput,
  parseKieTaskPayload,
  type ParsedKieResult,
  type UnifiedGenerationInputs,
} from "./kie-adapter.service";

export type SupportedAiProvider = "kie" | "apimart";

export function normalizeAiProvider(
  provider?: string | null
): SupportedAiProvider {
  const p = (provider ?? "").trim().toLowerCase();
  if (p === "apimart" || p === "apimart.ai") {
    return "apimart";
  }
  return "kie";
}

export function buildProviderCreateTaskInput(
  model: AiModel,
  inputs: UnifiedGenerationInputs
): Record<string, unknown> {
  const provider = normalizeAiProvider(model.provider);
  if (provider === "apimart") {
    return buildApimartCreateTaskInput(model, inputs);
  }
  return buildKieCreateTaskInput(model, inputs);
}

export function parseProviderTaskPayload(
  providerName: string | null | undefined,
  payload: unknown
): ParsedKieResult {
  const provider = normalizeAiProvider(providerName);
  if (provider === "apimart") {
    return parseApimartTaskPayload(payload);
  }
  return parseKieTaskPayload(payload);
}
