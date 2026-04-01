// api/system.ts

import { apiRequest } from './client'

export interface LlmHealth {
  ok: boolean
  provider?: string
  endpoint: string
  model: string
  sdk_version: string
  responses_api: { ok: boolean; error: string | null }
  chat_completions: { ok: boolean; error: string | null }
}

export function getLlmHealth(): Promise<LlmHealth> {
  return apiRequest<LlmHealth>('/system/health/llm')
}
