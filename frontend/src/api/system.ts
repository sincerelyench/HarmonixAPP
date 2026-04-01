import { apiRequest } from "./client";

export type LlmHealth = {
  ok: boolean;
  provider?: string;
  endpoint: string;
  model: string;
  sdk_version: string;
  responses_api: {
    ok: boolean;
    error: string | null;
  };
  chat_completions: {
    ok: boolean;
    error: string | null;
  };
};

export async function getLlmHealth() {
  return apiRequest<LlmHealth>("/system/health/llm");
}
