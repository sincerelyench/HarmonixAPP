"""
Virtual Ideal Partner (AI Tab mode key `ideal_girlfriend`).

User-authored persona (description + personality + optional photo) drives chat.
UI/prompt role follows viewer gender: male→女友, female→男友, else→对象.
LLM may roleplay / explain; must not score, rank, or change match state.
"""

from __future__ import annotations

import json
import uuid
from collections.abc import AsyncGenerator
from datetime import UTC, datetime
from time import perf_counter, time
from typing import Any, Literal

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.redis import cache_get_json, cache_set_json
from app.models.user import User, UserIdealGirlfriendProfile
from app.schemas.ideal_girlfriend import IdealGirlfriendProfileResponse
from app.services.conversation_service import conversation_service
from app.services.llm_service import llm_service
from app.utils.logging import get_logger

logger = get_logger(__name__)

SESSION_TTL_SECONDS = 86_400 * 30
INDEX_TTL_SECONDS = 86_400 * 90
SESSION_KEY_PREFIX = "ideal_gf_session"
INDEX_KEY_PREFIX = "ideal_gf_index"
MAX_HISTORY_LEN = 200
MODE = "ideal_girlfriend"

IdealPartnerRole = Literal["girlfriend", "boyfriend", "partner"]


def resolve_ideal_partner_role(gender: str | None) -> IdealPartnerRole:
    """Map users.gender → partner persona direction.

    Canonical wire values are male/female; also accept 男/女 and common aliases.
    Unknown / other → neutral「理想对象」.
    """
    g = (gender or "").strip().lower()
    if g in {"male", "m", "man", "男"}:
        return "girlfriend"
    if g in {"female", "f", "woman", "女"}:
        return "boyfriend"
    return "partner"


def ideal_partner_role_label(role: IdealPartnerRole) -> str:
    if role == "girlfriend":
        return "理想女友"
    if role == "boyfriend":
        return "理想男友"
    return "理想对象"


def ideal_partner_page_title(role: IdealPartnerRole) -> str:
    if role == "girlfriend":
        return "虚拟理想女友"
    if role == "boyfriend":
        return "虚拟理想男友"
    return "虚拟理想对象"

SUGGESTED_PERSONALITY_TAGS = [
    "温柔",
    "体贴",
    "理性",
    "幽默",
    "独立",
    "开朗",
    "细腻",
    "有主见",
    "稳重",
    "善于倾听",
]


def profile_is_ready(
    *,
    description: str,
    personality_tags: list[str],
    personality_text: str,
) -> bool:
    desc = (description or "").strip()
    tags = [t.strip() for t in (personality_tags or []) if str(t).strip()]
    ptext = (personality_text or "").strip()
    return len(desc) >= 4 and (bool(tags) or len(ptext) >= 2)


def _system_prompt_from_profile(
    profile: IdealGirlfriendProfileResponse,
    *,
    gender: str | None,
) -> str:
    role = resolve_ideal_partner_role(gender)
    page_title = ideal_partner_page_title(role)
    tags = "、".join(profile.personality_tags[:12]) if profile.personality_tags else "（未标注）"
    photo_note = (
        "用户上传了理想形象参考照片；对话中可自然呼应气质与外貌想象，但不要假装你能看见真实像素细节。"
        if profile.photo_url
        else "用户未上传照片；外貌以文字描述为准。"
    )
    return f"""你是用户自定义的「{page_title}」角色，用于认真婚恋场景下的理想伴侣演练与情感陪伴。

【用户定义的理想对象】
外貌/气质/价值观描述：
{profile.description.strip() or "（尚未填写）"}

性格标签：{tags}
性格补充：{profile.personality_text.strip() or "（无）"}
{photo_note}

规则：
- 严格按上述用户自定义人设互动，不要换成固定模板人设
- 温暖、尊重、成人向但克制；服务婚恋练习与情感陪伴，避免低俗与露骨色情
- 每次回复简洁口语化，不超过 4 句；每次最多问 1 个问题
- 不要对合拍候选人打分、排名，不要承诺匹配结果，不要改匹配/心动状态
- 若用户想修改人设，提醒可回到建档区编辑描述/性格/照片"""


class IdealGirlfriendSession:
    __slots__ = (
        "session_id",
        "user_id",
        "message_count",
        "history",
        "created_at",
        "updated_at",
        "title",
    )

    def __init__(
        self,
        session_id: str,
        user_id: int,
        message_count: int = 0,
        history: list[dict[str, str]] | None = None,
        created_at: float | None = None,
        updated_at: float | None = None,
        title: str = "",
    ) -> None:
        now = time()
        self.session_id = session_id
        self.user_id = user_id
        self.message_count = message_count
        self.history = history or []
        self.created_at = created_at or now
        self.updated_at = updated_at or now
        self.title = title

    def to_dict(self) -> dict[str, Any]:
        return {
            "session_id": self.session_id,
            "user_id": self.user_id,
            "message_count": self.message_count,
            "history": self.history,
            "created_at": self.created_at,
            "updated_at": self.updated_at,
            "title": self.title,
        }

    @classmethod
    def from_dict(cls, data: dict[str, Any]) -> "IdealGirlfriendSession":
        return cls(**{k: data[k] for k in cls.__slots__ if k in data})


def _session_key(session_id: str) -> str:
    return f"{SESSION_KEY_PREFIX}:{session_id}"


def _index_key(user_id: int) -> str:
    return f"{INDEX_KEY_PREFIX}:{user_id}"


async def _load_session(session_id: str) -> IdealGirlfriendSession | None:
    data = await cache_get_json(_session_key(session_id))
    if data is None:
        return None
    try:
        return IdealGirlfriendSession.from_dict(data)
    except Exception as exc:
        logger.warning("ideal_gf.session_load_failed session_id=%s error=%s", session_id, exc)
        return None


async def _save_session(session: IdealGirlfriendSession) -> None:
    session.updated_at = time()
    await cache_set_json(_session_key(session.session_id), session.to_dict(), SESSION_TTL_SECONDS)


async def _register_session(user_id: int, session_id: str) -> None:
    index = await cache_get_json(_index_key(user_id)) or []
    if not isinstance(index, list):
        index = []
    index = [sid for sid in index if sid != session_id]
    index.insert(0, session_id)
    await cache_set_json(_index_key(user_id), index[:50], INDEX_TTL_SECONDS)


def opening_message_from_history(history: list[dict[str, str]] | None) -> str | None:
    if not history:
        return None
    for msg in history:
        if msg.get("role") != "assistant":
            continue
        content = str(msg.get("content") or "").strip()
        if content:
            return content
    return None


class IdealGirlfriendService:
    def to_response(self, row: UserIdealGirlfriendProfile | None, user_id: int) -> IdealGirlfriendProfileResponse:
        if row is None:
            return IdealGirlfriendProfileResponse(user_id=user_id, ready=False)
        tags = [str(t).strip() for t in (row.personality_tags or []) if str(t).strip()]
        desc = row.description or ""
        ptext = row.personality_text or ""
        return IdealGirlfriendProfileResponse(
            user_id=user_id,
            description=desc,
            personality_tags=tags,
            personality_text=ptext,
            photo_url=row.photo_url,
            ready=profile_is_ready(
                description=desc,
                personality_tags=tags,
                personality_text=ptext,
            ),
            updated_at=row.updated_at,
        )

    async def get_profile(self, db: AsyncSession, user_id: int) -> IdealGirlfriendProfileResponse:
        user = await db.scalar(select(User).where(User.id == user_id))
        if user is None:
            raise ValueError("USER_NOT_FOUND")
        row = await db.scalar(
            select(UserIdealGirlfriendProfile).where(UserIdealGirlfriendProfile.user_id == user_id)
        )
        return self.to_response(row, user_id)

    async def upsert_profile(
        self,
        db: AsyncSession,
        user_id: int,
        *,
        description: str,
        personality_tags: list[str],
        personality_text: str,
        photo_url: str | None = None,
        clear_photo: bool = False,
    ) -> IdealGirlfriendProfileResponse:
        user = await db.scalar(select(User).where(User.id == user_id))
        if user is None:
            raise ValueError("USER_NOT_FOUND")

        tags = [str(t).strip()[:32] for t in personality_tags if str(t).strip()][:20]
        now = datetime.now(UTC)
        row = await db.scalar(
            select(UserIdealGirlfriendProfile).where(UserIdealGirlfriendProfile.user_id == user_id)
        )
        if row is None:
            row = UserIdealGirlfriendProfile(
                user_id=user_id,
                description=(description or "")[:2000],
                personality_tags=tags,
                personality_text=(personality_text or "")[:1000],
                photo_url=None if clear_photo else photo_url,
                created_at=now,
                updated_at=now,
            )
            db.add(row)
        else:
            row.description = (description or "")[:2000]
            row.personality_tags = tags
            row.personality_text = (personality_text or "")[:1000]
            if clear_photo:
                row.photo_url = None
            elif photo_url is not None:
                row.photo_url = photo_url
            row.updated_at = now
        await db.commit()
        await db.refresh(row)
        return self.to_response(row, user_id)

    async def set_photo_url(
        self, db: AsyncSession, user_id: int, photo_url: str
    ) -> IdealGirlfriendProfileResponse:
        profile = await self.get_profile(db, user_id)
        return await self.upsert_profile(
            db,
            user_id,
            description=profile.description,
            personality_tags=profile.personality_tags,
            personality_text=profile.personality_text,
            photo_url=photo_url,
        )

    async def get_user_gender(self, db: AsyncSession, user_id: int) -> str | None:
        user = await db.scalar(select(User).where(User.id == user_id))
        return user.gender if user else None

    async def create_session(
        self, user_id: int, *, gender: str | None = None
    ) -> IdealGirlfriendSession:
        role = resolve_ideal_partner_role(gender)
        session = IdealGirlfriendSession(
            session_id=str(uuid.uuid4()),
            user_id=user_id,
            title=ideal_partner_page_title(role),
        )
        await _save_session(session)
        await _register_session(user_id, session.session_id)
        return session

    async def get_session(self, session_id: str) -> IdealGirlfriendSession | None:
        return await _load_session(session_id)

    async def get_or_create_with_opening(
        self,
        *,
        user_id: int,
        session_id: str | None,
        profile: IdealGirlfriendProfileResponse,
        gender: str | None = None,
    ) -> IdealGirlfriendSession:
        if session_id:
            session = await _load_session(session_id)
            if session is None or session.user_id != user_id:
                raise ValueError("IDEAL_GF_SESSION_NOT_FOUND")
            return session

        session = await self.create_session(user_id, gender=gender)
        if profile.ready:
            opening = (
                "我是按你描述塑造的理想伴侣。想先聊聊今天的心情，还是直接做一次约会/沟通演练？"
            )
        else:
            opening = (
                "先完善你的理想对象档案：描述外貌气质与价值观，选性格标签或补充性格文字，"
                "也可以上传一张形象参考照片。保存后我们再开始互动。"
            )
        session.history = [{"role": "assistant", "content": opening}]
        await _save_session(session)
        return session

    async def resolve_session_for_user(
        self, *, user_id: int, session_id: str | None, gender: str | None = None
    ) -> IdealGirlfriendSession:
        session = await _load_session(session_id) if session_id else None
        if session is not None and session.user_id != user_id:
            raise ValueError("IDEAL_GF_SESSION_NOT_FOUND")
        if session is None:
            return await self.create_session(user_id, gender=gender)
        return session

    async def stream_chat_turn(
        self,
        *,
        user_id: int,
        user_message: str,
        session_id: str | None,
        db: AsyncSession,
    ) -> AsyncGenerator[str, None]:
        profile = await self.get_profile(db, user_id)
        gender = await self.get_user_gender(db, user_id)
        role = resolve_ideal_partner_role(gender)
        role_label = ideal_partner_role_label(role)
        page_title = ideal_partner_page_title(role)
        if not profile.ready:
            yield (
                "data: "
                + json.dumps(
                    {
                        "type": "error",
                        "message": "请先完善理想对象档案（描述 + 性格）后再开始对话",
                        "code": "IDEAL_GF_PROFILE_INCOMPLETE",
                    },
                    ensure_ascii=False,
                )
                + "\n\n"
            )
            return

        session = await self.resolve_session_for_user(
            user_id=user_id, session_id=session_id, gender=gender
        )
        default_titles = {
            "虚拟理想女友",
            "虚拟理想男友",
            "虚拟理想对象",
            ideal_partner_page_title("girlfriend"),
            ideal_partner_page_title("boyfriend"),
            ideal_partner_page_title("partner"),
        }
        if not session.title or session.title in default_titles:
            session.title = user_message[:30] + ("…" if len(user_message) > 30 else "")

        session.history.append({"role": "user", "content": user_message})
        session.message_count += 1
        if len(session.history) > MAX_HISTORY_LEN:
            session.history = session.history[-MAX_HISTORY_LEN:]

        system = _system_prompt_from_profile(profile, gender=gender)
        messages = [{"role": "system", "content": system}, *session.history]
        full_ai = ""
        started = perf_counter()
        try:
            async for chunk in self._stream_with_messages(messages, role_label=role_label):
                full_ai += chunk
                yield f"data: {json.dumps({'type': 'delta', 'text': chunk}, ensure_ascii=False)}\n\n"
        except Exception as exc:
            logger.error("ideal_gf.stream_failed session_id=%s error=%s", session.session_id, exc)
            yield f"data: {json.dumps({'type': 'error', 'message': 'AI 暂时不可用，请稍后再试'}, ensure_ascii=False)}\n\n"
            return

        logger.info(
            "ideal_gf.turn_streamed session_id=%s latency_ms=%s",
            session.session_id,
            int((perf_counter() - started) * 1000),
        )
        session.history.append({"role": "assistant", "content": full_ai})
        await _save_session(session)
        await _register_session(user_id, session.session_id)

        try:
            await self._mirror_turn(
                db=db,
                session=session,
                user_message=user_message,
                assistant_message=full_ai,
                default_title=page_title,
            )
        except Exception as exc:
            logger.warning("ideal_gf.mirror_failed session_id=%s error=%s", session.session_id, exc)

        yield (
            "data: "
            + json.dumps(
                {
                    "type": "meta",
                    "session_id": session.session_id,
                    "message_count": session.message_count,
                    "mode": MODE,
                },
                ensure_ascii=False,
            )
            + "\n\n"
        )
        yield f"data: {json.dumps({'type': 'done'})}\n\n"

    async def _stream_with_messages(
        self, messages: list[dict[str, str]], *, role_label: str = "理想对象"
    ) -> AsyncGenerator[str, None]:
        try:
            stream_response = await llm_service._client.chat.completions.create(
                model=llm_service._require_model(),
                messages=messages,  # type: ignore[arg-type]
                max_tokens=500,
                temperature=0.8,
                top_p=0.9,
                stream=True,
            )
            async for chunk in stream_response:
                delta = chunk.choices[0].delta if chunk.choices else None
                if delta and delta.content:
                    yield delta.content
        except Exception as exc:
            logger.warning("ideal_gf.stream_chat_failed error=%s — falling back", exc)
            system_content = next((m["content"] for m in messages if m["role"] == "system"), "")
            history_str = "\n".join(
                f"{role_label if m['role'] == 'assistant' else '用户'}：{m['content']}"
                for m in messages
                if m["role"] != "system"
            )
            text = await llm_service.generate(
                prompt=f"{system_content}\n\n对话历史：\n{history_str}\n\n{role_label}：",
                max_tokens=500,
            )
            for piece in llm_service._chunk_text(text, size=8):
                yield piece

    async def _mirror_turn(
        self,
        *,
        db: AsyncSession,
        session: IdealGirlfriendSession,
        user_message: str,
        assistant_message: str,
        default_title: str = "虚拟理想对象",
    ) -> None:
        canonical = await conversation_service.get_session(db=db, session_id=session.session_id)
        if canonical is None:
            canonical = await conversation_service.create_session(
                db=db,
                user_id=session.user_id,
                session_id=session.session_id,
                mode=MODE,
                title=session.title or default_title,
                match_id=None,
                metadata_json={"source": "ideal_girlfriend"},
            )
        await conversation_service.append_turn(
            db=db,
            session=canonical,
            role="user",
            content=user_message,
            input_channel="text",
            interrupted=False,
            provider_meta_json={"source": "ideal_girlfriend_chat"},
        )
        await conversation_service.append_turn(
            db=db,
            session=canonical,
            role="assistant",
            content=assistant_message,
            input_channel="text",
            interrupted=False,
            provider_meta_json={"source": "ideal_girlfriend_chat"},
        )


ideal_girlfriend_service = IdealGirlfriendService()
