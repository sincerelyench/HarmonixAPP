"""
AI auxiliary endpoints:
  POST /ai/speech-to-text          — transcribe uploaded audio file (mp3/wav/m4a)
  GET  /ai/daily-question          — return today's question for the user (Redis cached)
  POST /ai/daily-question/answer   — submit user's answer + get LLM reflection
  GET  /ai/discover-topics         — return 3 curated conversation topics for the Discover tab
"""

import hashlib
import random
from datetime import datetime, timezone
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, UploadFile

from app.api.deps import get_current_user
from app.config import get_settings
from app.db.redis import cache_get_json, cache_set_json
from app.schemas.ai import (
    DailyQuestionAnswerRequest,
    DailyQuestionAnswerResponse,
    DailyQuestionResponse,
    DiscoverTopic,
    DiscoverTopicsResponse,
    SpeechToTextResponse,
)
from app.utils.logging import get_logger

router = APIRouter(prefix="/ai", tags=["ai"])
settings = get_settings()
logger = get_logger(__name__)


# ── Daily question pool ────────────────────────────────────────────────────────
# 30 questions; date selects one deterministically, ensuring same Q per calendar day.
_QUESTIONS = [
    "你觉得在一段感情中，什么是最重要的？",
    "描述一次让你印象深刻的约会经历。",
    "你认为真正的契合是什么感觉？",
    "当你和伴侣意见不同时，你通常怎么处理？",
    "你对'爱情'和'责任'的关系是怎么理解的？",
    "你有什么一直想做但还没做的事情？",
    "你理想中的周末是怎么度过的？",
    "在感情中，你是更主动还是更被动的那一方？",
    "你觉得什么样的人适合和你在一起长久走下去？",
    "你对未来五年的生活有什么期待？",
    "你最珍视的个人品质是什么？",
    "你喜欢怎样的相处方式：黏在一起还是保持各自空间？",
    "你觉得双方家庭在一段感情中扮演什么角色？",
    "你愿意为感情做出哪些妥协，又有哪些是底线？",
    "你对金钱观的看法是什么？你们会一起管理财务吗？",
    "你喜欢旅行吗？理想的旅行方式是什么？",
    "你觉得'先了解再喜欢'和'先喜欢再了解'哪种更适合你？",
    "你最后一次真心大笑是什么时候？原因是什么？",
    "如果可以改变自己某一点，你会改变什么？",
    "你觉得维持长久感情的秘诀是什么？",
    "你在乎另一半的经济状况吗？为什么？",
    "你觉得自己在感情里容易受伤的地方是哪里？",
    "你有什么特别的生活习惯或坚持？",
    "你最希望另一半能理解你的什么？",
    "在感情里，安全感对你来说意味着什么？",
    "你觉得争吵对感情是有益还是有害的？",
    "你最想去哪个城市生活？为什么？",
    "你觉得陪伴和激情在感情中各占多重要？",
    "你有没有因为感情受过很深的伤？它教会了你什么？",
    "你对'合适的人'和'对的时间'哪个更看重？",
]


def _daily_question_for(user_id: int, today_str: str) -> tuple[str, str]:
    """Return (question, question_id) deterministically for a user+date pair."""
    seed = hashlib.sha256(f"{user_id}:{today_str}".encode()).digest()
    idx = int.from_bytes(seed[:2], "big") % len(_QUESTIONS)
    question = _QUESTIONS[idx]
    question_id = f"dq:{user_id}:{today_str}"
    return question, question_id


def _today_str() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%d")


def _seconds_until_midnight_utc() -> int:
    now = datetime.now(timezone.utc)
    next_midnight = now.replace(hour=0, minute=0, second=0, microsecond=0)
    # advance to next day
    from datetime import timedelta
    next_midnight = next_midnight + timedelta(days=1)
    return max(1, int((next_midnight - now).total_seconds()))


# ── Speech-to-text ─────────────────────────────────────────────────────────────


@router.post("/speech-to-text", response_model=SpeechToTextResponse)
async def speech_to_text(
    file: UploadFile,
    current_user_id: Annotated[int, Depends(get_current_user)],
) -> SpeechToTextResponse:
    """
    Transcribe an uploaded audio file using the configured ASR provider.
    Accepts mp3, wav, m4a. Falls back to a descriptive error if ASR is not configured.
    """
    if not settings.asr_api_key:
        raise HTTPException(
            status_code=503,
            detail={
                "code": "ASR_UNAVAILABLE",
                "message": "语音识别功能暂未配置，请使用文字输入",
            },
        )

    audio_bytes = await file.read()
    filename = file.filename or "audio.mp3"
    content_type = file.content_type or "audio/mpeg"

    logger.info("asr.request user_id=%s filename=%s size=%s", current_user_id, filename, len(audio_bytes))

    try:
        from openai import AsyncOpenAI

        client = AsyncOpenAI(
            base_url=settings.asr_endpoint or settings.llm_endpoint,
            api_key=settings.asr_api_key,
        )

        # Use OpenAI-compatible Whisper transcription endpoint
        import io
        audio_file = io.BytesIO(audio_bytes)
        audio_file.name = filename

        transcript = await client.audio.transcriptions.create(
            model=settings.asr_model,
            file=(filename, audio_bytes, content_type),
            language="zh",
        )
        text = transcript.text.strip()
        logger.info("asr.success user_id=%s chars=%s", current_user_id, len(text))
        return SpeechToTextResponse(text=text)

    except Exception as exc:
        logger.error("asr.failed user_id=%s error=%s", current_user_id, exc)
        raise HTTPException(
            status_code=503,
            detail={
                "code": "ASR_FAILED",
                "message": "语音识别失败，请重试或改用文字输入",
            },
        ) from exc


# ── Daily question ─────────────────────────────────────────────────────────────


@router.get("/daily-question", response_model=DailyQuestionResponse)
async def get_daily_question(
    current_user_id: Annotated[int, Depends(get_current_user)],
) -> DailyQuestionResponse:
    """
    Return today's question for the authenticated user.
    The question is stable per user per calendar day (UTC).
    Caches the answered state in Redis until end of day.
    """
    today = _today_str()
    question, question_id = _daily_question_for(current_user_id, today)

    # Check if already answered today
    answer_key = f"dq_answer:{question_id}"
    cached_answer = await cache_get_json(answer_key)

    return DailyQuestionResponse(
        question=question,
        question_id=question_id,
        answered=cached_answer is not None,
        user_answer=cached_answer.get("answer") if isinstance(cached_answer, dict) else None,
    )


@router.post("/daily-question/answer", response_model=DailyQuestionAnswerResponse)
async def answer_daily_question(
    payload: DailyQuestionAnswerRequest,
    current_user_id: Annotated[int, Depends(get_current_user)],
) -> DailyQuestionAnswerResponse:
    """
    Submit the user's answer to today's question and get a short LLM reflection.
    The answer+reflection are cached until end of day (TTL = seconds until midnight UTC).
    """
    if not payload.answer.strip():
        raise HTTPException(status_code=422, detail={"code": "EMPTY_ANSWER", "message": "答案不能为空"})

    today = _today_str()
    question, question_id = _daily_question_for(current_user_id, today)

    ttl = _seconds_until_midnight_utc()

    # Generate LLM reflection
    reflection = await _generate_reflection(question, payload.answer.strip(), current_user_id)

    # Cache answer + reflection
    answer_key = f"dq_answer:{question_id}"
    await cache_set_json(answer_key, {"answer": payload.answer.strip(), "reflection": reflection}, ttl)

    logger.info("daily_question.answered user_id=%s question_id=%s", current_user_id, question_id)
    return DailyQuestionAnswerResponse(question_id=question_id, reflection=reflection)


async def _generate_reflection(question: str, answer: str, user_id: int) -> str:
    """Generate a warm, one-sentence LLM reflection on the user's daily-question answer."""
    try:
        from app.services.llm_service import llm_service

        prompt = (
            f"用户回答了每日一题。请用温暖、简洁的语气给出一句话的感想或鼓励（不超过40字），"
            f"让用户感到被理解。\n\n题目：{question}\n用户回答：{answer}"
        )
        reflection = await llm_service.generate(prompt, max_tokens=80)
        return reflection.strip() or "感谢你的分享，真实的自我最有魅力 ✨"
    except Exception as exc:
        logger.warning("daily_question.reflection_failed user_id=%s error=%s", user_id, exc)
        return "感谢你的分享，真实的自我最有魅力 ✨"


# ── Discover topics ────────────────────────────────────────────────────────────
# Static topic pool, grouped by category.
# TODO: Upgrade path — when user_traits and click_history are available, replace
#       random sampling with LLM-ranked personalised selection:
#         1. Filter by user's onboarding stage (skip "progress" topics post-extraction)
#         2. Score each topic against user_traits for relevance
#         3. Down-rank topics present in click_history (last 7 days)
#         4. Call LLM to rewrite topic text to match user's language style
# Signature is intentionally preserved for that upgrade:
#   _sample_topics(user_traits=None, click_history=None)

_TOPIC_POOL: list[dict] = [
    # progress — guide user back to onboarding / milestone actions
    {"id": "p1", "text": "帮我梳理一下目前的匹配进度", "category": "progress",
     "prompt": "请帮我看看我目前在合拍的哪个阶段，还需要做些什么？"},
    {"id": "p2", "text": "我想了解 AI 是怎么帮我匹配的", "category": "progress",
     "prompt": "你是怎么帮我找到合适的人的？能解释一下匹配逻辑吗？"},
    {"id": "p3", "text": "带我完成 AI 深度了解对话", "category": "progress",
     "prompt": "我想开始 AI 深度了解对话，帮助系统更了解我。"},

    # daily — reflective / self-awareness prompts
    {"id": "d1", "text": "我在感情里最大的恐惧是什么？", "category": "daily",
     "prompt": "我想聊聊我在感情里最深的恐惧，帮我梳理一下。"},
    {"id": "d2", "text": "我理想中的另一半是什么样的？", "category": "daily",
     "prompt": "我想描述一下我理想中的另一半，帮我看看这些期待合不合理。"},
    {"id": "d3", "text": "上一段感情教会了我什么？", "category": "daily",
     "prompt": "我想聊聊上一段感情对我的影响，帮我整理一下收获。"},
    {"id": "d4", "text": "我现在处于什么状态？", "category": "daily",
     "prompt": "我想聊聊我最近的状态，感情上和生活上都有点乱，帮我理清楚。"},
    {"id": "d5", "text": "我对婚姻真实的期待是什么？", "category": "daily",
     "prompt": "我想认真聊聊我对婚姻的期待，不是说给别人听的那种。"},

    # emotion — emotional support / anxiety relief
    {"id": "e1", "text": "感觉反复相亲很累，想倾诉一下", "category": "emotion",
     "prompt": "我最近相亲太多了，感觉很累很迷茫，想找人聊聊。"},
    {"id": "e2", "text": "我有点担心自己找不到合适的人", "category": "emotion",
     "prompt": "我有些焦虑，害怕自己最终找不到合适的另一半，想聊聊。"},
    {"id": "e3", "text": "最近情绪低落，想疏导一下", "category": "emotion",
     "prompt": "我最近情绪不太好，有些低落，想找人聊聊心情。"},
    {"id": "e4", "text": "被拒绝了，不知道怎么面对", "category": "emotion",
     "prompt": "我刚被对方拒绝了，心里有点难受，想聊聊怎么调整。"},

    # coach — actionable relationship skills
    {"id": "c1", "text": "第一次见面怎么打破冷场？", "category": "coach",
     "prompt": "我下周有个约会，想学一些打破冷场的技巧，帮我准备一下。"},
    {"id": "c2", "text": "如何自然地表达对对方的好感？", "category": "coach",
     "prompt": "我喜欢一个人，但不知道怎么自然地表达好感，帮我想想。"},
    {"id": "c3", "text": "约会结束后要怎么跟进联系？", "category": "coach",
     "prompt": "约会挺顺利的，但我不确定后续怎么跟进才自然，帮我出主意。"},
    {"id": "c4", "text": "怎么在聊天中展现真实的自己？", "category": "coach",
     "prompt": "我和别人聊天容易变得很刻意，想学怎么更自然地展现自己。"},
]


def _sample_topics(
    user_traits: dict | None = None,  # TODO: use for personalised scoring
    click_history: list[str] | None = None,  # TODO: use for down-ranking seen topics
) -> list[DiscoverTopic]:
    """
    Sample 3 topics from the pool: 1 progress + 1 emotion/daily + 1 coach/daily.
    Pure static random for now; signature preserved for future personalised upgrade.
    """
    by_cat: dict[str, list[dict]] = {}
    for t in _TOPIC_POOL:
        by_cat.setdefault(t["category"], []).append(t)

    # Guarantee at least one "progress" topic to guide new users back
    progress_pick = random.choice(by_cat.get("progress", _TOPIC_POOL[:1]))

    # One emotional/reflective topic
    emotional_pool = by_cat.get("emotion", []) + by_cat.get("daily", [])
    emotional_pick = random.choice(emotional_pool)

    # One coach/skill topic
    coach_pool = by_cat.get("coach", []) + by_cat.get("daily", [])
    # Avoid duplicating the emotional pick
    coach_pool = [t for t in coach_pool if t["id"] != emotional_pick["id"]]
    coach_pick = random.choice(coach_pool) if coach_pool else random.choice(_TOPIC_POOL)

    return [
        DiscoverTopic(**progress_pick),
        DiscoverTopic(**emotional_pick),
        DiscoverTopic(**coach_pick),
    ]


def _time_slot() -> str:
    hour = datetime.now(timezone.utc).hour + 8  # approximate CST
    hour %= 24
    if 5 <= hour < 12:
        return "morning"
    if 12 <= hour < 18:
        return "afternoon"
    if 18 <= hour < 22:
        return "evening"
    return "night"


@router.get("/discover-topics", response_model=DiscoverTopicsResponse)
async def get_discover_topics(
    current_user_id: Annotated[int, Depends(get_current_user)],
) -> DiscoverTopicsResponse:
    """
    Return 3 curated conversation topic suggestions for the Discover tab.
    Topics are sampled randomly from a static pool for now.
    Each request may return different topics (non-deterministic by design).

    TODO: Personalise using user_traits + click_history once onboarding extraction
    is complete. See _sample_topics() for the planned upgrade path.
    """
    topics = _sample_topics()
    logger.info("discover_topics.served user_id=%s count=%s", current_user_id, len(topics))
    return DiscoverTopicsResponse(topics=topics, time_slot=_time_slot())
