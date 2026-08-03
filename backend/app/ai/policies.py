from __future__ import annotations

from dataclasses import dataclass

from app.config import get_settings

settings = get_settings()


@dataclass(frozen=True, slots=True)
class AIPurposePolicy:
    purpose: str
    model: str | None
    max_tokens: int
    timeout_seconds: float
    temperature: float = 0.2
    top_p: float = 0.8


_POLICIES = {
    "onboard.chat": AIPurposePolicy(
        purpose="onboard.chat",
        model=settings.doubao_llm_model,
        max_tokens=400,
        timeout_seconds=30,
        temperature=0.75,
        top_p=0.9,
    ),
    "onboard.opening": AIPurposePolicy(
        purpose="onboard.opening",
        model=settings.doubao_llm_model,
        max_tokens=150,
        timeout_seconds=15,
        temperature=0.45,
        top_p=0.9,
    ),
    "onboard.turn_analysis": AIPurposePolicy(
        purpose="onboard.turn_analysis",
        model=settings.doubao_llm_model,
        max_tokens=400,
        timeout_seconds=2,
    ),
    "onboard.steering": AIPurposePolicy(
        purpose="onboard.steering",
        model=settings.doubao_llm_model,
        max_tokens=200,
        timeout_seconds=5,
    ),
    "companion.chat": AIPurposePolicy(
        purpose="companion.chat",
        model=settings.doubao_llm_model,
        max_tokens=300,
        timeout_seconds=30,
        temperature=0.8,
        top_p=0.9,
    ),
    "memory.extract": AIPurposePolicy(
        purpose="memory.extract",
        model=settings.doubao_llm_model,
        max_tokens=1000,
        timeout_seconds=20,
    ),
    "embedding.profile": AIPurposePolicy(
        purpose="embedding.profile",
        model=settings.doubao_embedding_model,
        max_tokens=0,
        timeout_seconds=20,
    ),
    "asr.oneshot": AIPurposePolicy(
        purpose="asr.oneshot",
        model=None,
        max_tokens=0,
        timeout_seconds=settings.doubao_speech_timeout_seconds,
    ),
    "voice.realtime_session": AIPurposePolicy(
        purpose="voice.realtime_session",
        model=settings.doubao_realtime_dialog_model,
        max_tokens=0,
        timeout_seconds=10,
    ),
}


def get_ai_policy(purpose: str) -> AIPurposePolicy:
    try:
        return _POLICIES[purpose]
    except KeyError as exc:
        raise ValueError(f"未知 AI purpose: {purpose}") from exc
