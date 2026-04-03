import { apiRequest } from "./client";

export interface DailyQuestion {
  question: string;
  question_id: string;
  answered: boolean;
  user_answer: string | null;
}

export interface DailyQuestionAnswerResponse {
  question_id: string;
  reflection: string;
}

export function getDailyQuestion(): Promise<DailyQuestion> {
  return apiRequest<DailyQuestion>("/ai/daily-question");
}

export function answerDailyQuestion(answer: string): Promise<DailyQuestionAnswerResponse> {
  return apiRequest<DailyQuestionAnswerResponse>("/ai/daily-question/answer", {
    method: "POST",
    body: JSON.stringify({ answer }),
  });
}

// ── Discover topics ────────────────────────────────────────────────────────────

export interface DiscoverTopic {
  id: string;
  text: string;      // display text shown on the card
  category: string;  // "progress" | "daily" | "emotion" | "coach"
  prompt: string;    // pre-fill text sent into companion chat when tapped
}

export interface DiscoverTopicsResponse {
  topics: DiscoverTopic[];   // always 3 items
  time_slot: string;         // "morning" | "afternoon" | "evening" | "night"
}

export function getDiscoverTopics(): Promise<DiscoverTopicsResponse> {
  return apiRequest<DiscoverTopicsResponse>("/ai/discover-topics");
}

