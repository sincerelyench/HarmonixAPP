// api/ai.ts — AI auxiliary endpoints (daily-question, speech-to-text, discover-topics)
import { apiRequest } from './client'

export interface DailyQuestion {
  question: string
  question_id: string
  answered: boolean
  user_answer: string | null
}

export interface DailyQuestionAnswerResponse {
  question_id: string
  reflection: string
}

export function getDailyQuestion(): Promise<DailyQuestion> {
  return apiRequest<DailyQuestion>('/ai/daily-question')
}

export function answerDailyQuestion(answer: string): Promise<DailyQuestionAnswerResponse> {
  return apiRequest<DailyQuestionAnswerResponse>('/ai/daily-question/answer', {
    method: 'POST',
    data: { answer },
  })
}

// ── Discover topics (P3) ──────────────────────────────────────────────────────

export interface DiscoverTopic {
  id: string
  category: string
  text: string
  prompt: string
}

export interface DiscoverTopicsResponse {
  topics: DiscoverTopic[]
}

export function getDiscoverTopics(): Promise<DiscoverTopicsResponse> {
  return apiRequest<DiscoverTopicsResponse>('/ai/discover-topics')
}
