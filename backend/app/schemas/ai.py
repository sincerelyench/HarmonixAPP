from pydantic import BaseModel


# ── Speech-to-text ─────────────────────────────────────────────────────────────


class SpeechToTextResponse(BaseModel):
    text: str


class TextToSpeechRequest(BaseModel):
    text: str
    voice: str | None = None


# ── Daily question ─────────────────────────────────────────────────────────────


class DailyQuestionResponse(BaseModel):
    question: str
    question_id: str  # stable per-user per-day key
    answered: bool
    user_answer: str | None = None


class DailyQuestionAnswerRequest(BaseModel):
    answer: str


class DailyQuestionAnswerResponse(BaseModel):
    question_id: str
    reflection: str  # short LLM-generated reflection on the answer


# ── Discover topics ────────────────────────────────────────────────────────────


class DiscoverTopic(BaseModel):
    id: str
    text: str      # display text shown on the card
    category: str  # "progress" | "daily" | "emotion" | "coach"
    prompt: str    # pre-fill text sent into companion chat when tapped


class DiscoverTopicsResponse(BaseModel):
    topics: list[DiscoverTopic]  # always 3 items
    time_slot: str               # "morning" | "afternoon" | "evening" | "night"
