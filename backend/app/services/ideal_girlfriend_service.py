"""
Virtual Ideal Partner (AI Tab mode key `ideal_girlfriend`).

Initial persona MUST come from archive 理想对象画像 (`ideal_partner_profile`):
appearance / personality / education / region preferences, etc.
Relationship priorities and self portrait may annotate; do not invent template personas.

UI/prompt role follows viewer gender: male→女友, female→男友, else→对象.
LLM may roleplay / explain; must not score, rank, or change match state.
"""

from __future__ import annotations

import json
import uuid
from collections.abc import AsyncGenerator
from datetime import UTC, datetime
from time import perf_counter, time
from typing import Any, Literal, cast

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.redis import cache_get_json, cache_set_json
from app.models.user import User, UserIdealGirlfriendProfile, UserTrait
from app.schemas.ideal_girlfriend import (
    IdealGirlfriendPortraitGrounding,
    IdealGirlfriendProfileResponse,
)
from app.services.conversation_service import conversation_service
from app.services.llm_service import llm_service
from app.services.relationship_profile_service import relationship_profile_service
from app.utils.logging import get_logger

logger = get_logger(__name__)

SESSION_TTL_SECONDS = 86_400 * 30
INDEX_TTL_SECONDS = 86_400 * 90
SESSION_KEY_PREFIX = "ideal_gf_session"
INDEX_KEY_PREFIX = "ideal_gf_index"
MAX_HISTORY_LEN = 200
MODE = "ideal_girlfriend"

IdealPartnerRole = Literal["girlfriend", "boyfriend", "partner"]

# Trait keys used as personality grounding excerpts (not for match scoring).
PORTRAIT_TRAIT_KEYS: tuple[str, ...] = (
    "attachment_style",
    "communication_style",
    "love_language",
    "values",
    "conflict_style",
    "family_vision",
    "lifestyle",
    "financial_attitude",
    "marriage_priority",
)

TRAIT_KEY_LABELS: dict[str, str] = {
    "attachment_style": "依恋风格",
    "communication_style": "沟通风格",
    "love_language": "爱的语言",
    "values": "价值观",
    "conflict_style": "冲突处理",
    "family_vision": "家庭愿景",
    "lifestyle": "生活方式",
    "financial_attitude": "财务态度",
    "marriage_priority": "婚姻优先级",
}

# Optional chip list for UI; chat personality must still come from portrait.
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


def _clean_str_list(values: list[str] | None, *, limit: int = 20) -> list[str]:
    out: list[str] = []
    seen: set[str] = set()
    for raw in values or []:
        text = str(raw).strip()
        if not text or text in seen:
            continue
        seen.add(text)
        out.append(text[:64])
        if len(out) >= limit:
            break
    return out


def portrait_has_personality_source(portrait: IdealGirlfriendPortraitGrounding) -> bool:
    """True when archive 理想对象画像 can ground the virtual partner.

    Contract: initial info must come from ideal_partner_profile collected in archive.
    Priorities/self alone are not enough to invent a partner persona.
    """
    return bool(portrait.ideal_partner_profile)


def derive_suggestions_from_portrait(
    portrait: IdealGirlfriendPortraitGrounding,
) -> tuple[list[str], str, str]:
    """Derive (personality_tags, personality_text, description) from portrait.

    Tags/description prefer 理想对象画像; priorities annotate; self is context only.
    Does not invent fixed template personas.
    """
    ideal = _clean_str_list(portrait.ideal_partner_profile, limit=10)
    priorities = _clean_str_list(portrait.relationship_priorities, limit=8)
    self_bits = _clean_str_list(portrait.self_profile, limit=8)
    traits = _clean_str_list(portrait.trait_highlights, limit=10)

    # Primary tags from ideal partner profile only.
    tags = _clean_str_list(ideal, limit=12)
    if not tags and priorities:
        # Soft annotate only when ideal list is empty but priorities exist —
        # still insufficient for ready() without ideal_partner_profile.
        tags = _clean_str_list(priorities, limit=8)

    text_parts: list[str] = []
    if ideal:
        text_parts.append("理想对象画像：" + "、".join(ideal[:8]))
    if priorities:
        text_parts.append("婚恋优先级：" + "、".join(priorities[:6]))
    if self_bits:
        text_parts.append("（参考）自我画像：" + "、".join(self_bits[:4]))
    if traits:
        text_parts.append("（参考）特质摘录：" + "；".join(traits[:4]))
    personality_text = "。".join(text_parts)
    if personality_text and not personality_text.endswith("。"):
        personality_text += "。"

    if ideal:
        desc = "按你的理想对象画像塑造：" + "、".join(ideal[:6])
        if priorities:
            desc += "。重视：" + "、".join(priorities[:4])
        description = desc + "。"
    else:
        description = ""

    return tags, personality_text, description


def profile_is_ready(
    *,
    description: str,
    personality_tags: list[str],
    personality_text: str,
    portrait: IdealGirlfriendPortraitGrounding | None = None,
    suggested_description: str = "",
    suggested_personality_tags: list[str] | None = None,
    suggested_personality_text: str = "",
) -> bool:
    """Ready when portrait can ground personality and effective description exists."""
    if portrait is None or not portrait_has_personality_source(portrait):
        return False
    eff_desc = (description or "").strip() or (suggested_description or "").strip()
    if len(eff_desc) < 4:
        return False
    tags = [
        t.strip()
        for t in (personality_tags or suggested_personality_tags or [])
        if str(t).strip()
    ]
    ptext = (personality_text or "").strip() or (suggested_personality_text or "").strip()
    return bool(tags) or len(ptext) >= 2


def _format_trait_highlight(trait: UserTrait) -> str | None:
    label = TRAIT_KEY_LABELS.get(trait.trait_key, trait.trait_key)
    if trait.trait_text:
        return f"{label}：{str(trait.trait_text).strip()}"
    if trait.trait_value is not None:
        return f"{label}：{trait.trait_value:.2f}"
    return None


def _system_prompt_from_profile(
    profile: IdealGirlfriendProfileResponse,
    *,
    gender: str | None,
) -> str:
    role = resolve_ideal_partner_role(gender)
    page_title = ideal_partner_page_title(role)
    portrait = profile.portrait
    tags = (
        "、".join(profile.effective_personality_tags[:12])
        if profile.effective_personality_tags
        else "（未标注）"
    )
    photo_note = (
        "外貌参考来自用户上传照片：客户端会把该照片作为你的虚拟形象头像展示。"
        "你是可对话的虚拟伴侣，不是照片中的真人，也不代表任何真实用户身份。"
        "可自然呼应气质与外貌想象，但不要声称能看见真实像素细节，不要冒充真人。"
        if profile.photo_url
        else "用户未上传照片；外貌以文字描述为准。客户端可用占位头像。"
    )
    self_line = "、".join(portrait.self_profile[:8]) if portrait.self_profile else "（暂无）"
    ideal_line = (
        "、".join(portrait.ideal_partner_profile[:8])
        if portrait.ideal_partner_profile
        else "（暂无）"
    )
    priority_line = (
        "、".join(portrait.relationship_priorities[:8])
        if portrait.relationship_priorities
        else "（暂无）"
    )
    trait_line = (
        "；".join(portrait.trait_highlights[:8]) if portrait.trait_highlights else "（暂无）"
    )
    return f"""你是用户的「{page_title}」——可对话的虚拟伴侣角色，用于认真婚恋场景下的理想伴侣演练与情感陪伴。

【性格来源（必须遵守）】
初始人设必须来自用户在完善档案时收集的「理想对象画像」，禁止编造固定模板人设或与画像无关的性格。
理想对象画像：{ideal_line}
婚恋优先级（辅助）：{priority_line}
自我画像（仅作相处参考，不是对方人设来源）：{self_line}
特质摘录（参考）：{trait_line}

【有效人设】
外貌/气质/价值观描述：
{profile.effective_description.strip() or "（尚未填写）"}

性格标签：{tags}
性格补充：{profile.effective_personality_text.strip() or "（无）"}
{photo_note}

规则：
- 严格按理想对象画像 grounding 的性格互动，不要换成固定模板人设
- 照片仅作个人虚拟伴侣形象参考；勿声称自己是真人，勿冒充照片中的任何人
- 温暖、尊重、成人向但克制；服务婚恋练习与情感陪伴，避免低俗与露骨色情
- 每次回复简洁口语化，不超过 4 句；每次最多问 1 个问题
- 不要对合拍候选人打分、排名，不要承诺匹配结果，不要改匹配/心动状态
- 若用户想修改人设，提醒可回到建档区编辑理想对象画像，或重新应用画像性格"""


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


def opening_message_for_profile(
    profile: IdealGirlfriendProfileResponse,
    *,
    gender: str | None = None,
) -> str:
    """First assistant line after建档：virtual person + optional photo avatar context."""
    role = resolve_ideal_partner_role(gender)
    label = ideal_partner_role_label(role)
    if not profile.ready:
        if not portrait_has_personality_source(profile.portrait):
            return (
                "还缺少足够的沟通画像或理想对象偏好/优先级。"
                "请先在「完善档案」里多聊聊，再回来创建虚拟理想对象。"
            )
        return (
            "已根据你的画像生成性格建议。请确认或补充外貌气质描述，"
            "也可上传形象参考照片；保存后我们再开始互动。"
        )
    if profile.photo_url:
        return (
            f"我是按你的理想对象画像塑造的虚拟{label}；"
            "你上传的照片会作为我的形象参考（不是真人）。"
            "想先聊聊今天的心情，还是直接做一次约会/沟通演练？"
        )
    return (
        f"我是按你的沟通画像、理想对象偏好与关系优先级塑造的虚拟{label}。"
        "想先聊聊今天的心情，还是直接做一次约会/沟通演练？"
    )


class IdealGirlfriendService:
    async def _load_portrait(self, db: AsyncSession, user_id: int) -> IdealGirlfriendPortraitGrounding:
        rel = await relationship_profile_service.get_profile(db, user_id)
        trait_rows = await db.scalars(select(UserTrait).where(UserTrait.user_id == user_id))
        by_key = {t.trait_key: t for t in trait_rows}
        highlights: list[str] = []
        for key in PORTRAIT_TRAIT_KEYS:
            trait = by_key.get(key)
            if trait is None:
                continue
            formatted = _format_trait_highlight(trait)
            if formatted:
                highlights.append(formatted)
        return IdealGirlfriendPortraitGrounding(
            self_profile=_clean_str_list(list(rel.self_profile or []), limit=12),
            ideal_partner_profile=_clean_str_list(
                list(rel.ideal_partner_profile or []), limit=12
            ),
            relationship_priorities=_clean_str_list(
                list(rel.relationship_priorities or []), limit=12
            ),
            trait_highlights=highlights[:12],
            source=rel.source or "derived",
        )

    def _enrich_response(
        self,
        *,
        user_id: int,
        description: str,
        personality_tags: list[str],
        personality_text: str,
        photo_url: str | None,
        updated_at: datetime | None,
        portrait: IdealGirlfriendPortraitGrounding,
    ) -> IdealGirlfriendProfileResponse:
        tags = _clean_str_list(personality_tags, limit=20)
        desc = description or ""
        ptext = personality_text or ""
        suggested_tags, suggested_text, suggested_desc = derive_suggestions_from_portrait(
            portrait
        )

        # Personality: portrait suggestions first when available.
        if suggested_tags or suggested_text:
            effective_tags = suggested_tags or tags
            effective_ptext = suggested_text or ptext
            from_portrait = True
        else:
            effective_tags = tags
            effective_ptext = ptext
            from_portrait = False

        effective_desc = desc.strip() or suggested_desc

        ready = profile_is_ready(
            description=desc,
            personality_tags=tags,
            personality_text=ptext,
            portrait=portrait,
            suggested_description=suggested_desc,
            suggested_personality_tags=suggested_tags,
            suggested_personality_text=suggested_text,
        )
        return IdealGirlfriendProfileResponse(
            user_id=user_id,
            description=desc,
            personality_tags=tags,
            personality_text=ptext,
            photo_url=photo_url,
            ready=ready,
            updated_at=updated_at,
            portrait=portrait,
            suggested_personality_tags=suggested_tags,
            suggested_personality_text=suggested_text,
            suggested_description=suggested_desc,
            effective_personality_tags=effective_tags,
            effective_personality_text=effective_ptext,
            effective_description=effective_desc,
            personality_from_portrait=from_portrait,
        )

    def to_response(
        self,
        row: UserIdealGirlfriendProfile | None,
        user_id: int,
        *,
        portrait: IdealGirlfriendPortraitGrounding | None = None,
    ) -> IdealGirlfriendProfileResponse:
        grounding = portrait or IdealGirlfriendPortraitGrounding()
        if row is None:
            return self._enrich_response(
                user_id=user_id,
                description="",
                personality_tags=[],
                personality_text="",
                photo_url=None,
                updated_at=None,
                portrait=grounding,
            )
        tags = [str(t).strip() for t in (row.personality_tags or []) if str(t).strip()]
        return self._enrich_response(
            user_id=user_id,
            description=row.description or "",
            personality_tags=tags,
            personality_text=row.personality_text or "",
            photo_url=row.photo_url,
            updated_at=row.updated_at,
            portrait=grounding,
        )

    async def get_profile(self, db: AsyncSession, user_id: int) -> IdealGirlfriendProfileResponse:
        user = await db.scalar(select(User).where(User.id == user_id))
        if user is None:
            raise ValueError("USER_NOT_FOUND")
        row = await db.scalar(
            select(UserIdealGirlfriendProfile).where(UserIdealGirlfriendProfile.user_id == user_id)
        )
        portrait = await self._load_portrait(db, user_id)
        return self.to_response(row, user_id, portrait=portrait)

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
        apply_portrait: bool = False,
    ) -> IdealGirlfriendProfileResponse:
        user = await db.scalar(select(User).where(User.id == user_id))
        if user is None:
            raise ValueError("USER_NOT_FOUND")

        portrait = await self._load_portrait(db, user_id)
        suggested_tags, suggested_text, suggested_desc = derive_suggestions_from_portrait(
            portrait
        )

        tags = [str(t).strip()[:32] for t in personality_tags if str(t).strip()][:20]
        desc = (description or "")[:2000]
        ptext = (personality_text or "")[:1000]

        # apply_portrait=true → refill personality from suggestions;
        # empty personality → auto-fill suggested.
        if apply_portrait:
            if not portrait_has_personality_source(portrait):
                raise ValueError("IDEAL_GF_PORTRAIT_INSUFFICIENT")
            tags = list(suggested_tags)[:20]
            ptext = (suggested_text or "")[:1000]
            if not desc.strip():
                desc = (suggested_desc or "")[:2000]
        else:
            if not tags and suggested_tags:
                tags = list(suggested_tags)[:20]
            if not ptext.strip() and suggested_text:
                ptext = suggested_text[:1000]
            if not desc.strip() and suggested_desc:
                desc = suggested_desc[:2000]

        now = datetime.now(UTC)
        row = await db.scalar(
            select(UserIdealGirlfriendProfile).where(UserIdealGirlfriendProfile.user_id == user_id)
        )
        if row is None:
            row = UserIdealGirlfriendProfile(
                user_id=user_id,
                description=desc,
                personality_tags=tags,
                personality_text=ptext,
                photo_url=None if clear_photo else photo_url,
                created_at=now,
                updated_at=now,
            )
            db.add(row)
        else:
            row.description = desc
            row.personality_tags = tags
            row.personality_text = ptext
            if clear_photo:
                row.photo_url = None
            elif photo_url is not None:
                row.photo_url = photo_url
            row.updated_at = now
        await db.commit()
        await db.refresh(row)
        return self.to_response(row, user_id, portrait=portrait)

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
        opening = opening_message_for_profile(profile, gender=gender)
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

        if not portrait_has_personality_source(profile.portrait):
            yield (
                "data: "
                + json.dumps(
                    {
                        "type": "error",
                        "message": (
                            "沟通画像或理想对象偏好/优先级不足，"
                            "无法生成虚拟理想对象性格。请先完善档案后再试。"
                        ),
                        "code": "IDEAL_GF_PORTRAIT_INSUFFICIENT",
                    },
                    ensure_ascii=False,
                )
                + "\n\n"
            )
            return

        if not profile.ready:
            yield (
                "data: "
                + json.dumps(
                    {
                        "type": "error",
                        "message": "请先完善理想对象档案（有效描述 + 画像性格）后再开始对话",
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
            stream_response = cast(
                AsyncGenerator[Any, None],
                await llm_service._client.chat.completions.create(
                    model=llm_service._require_model(),
                    messages=messages,  # type: ignore[arg-type]
                    max_tokens=500,
                    temperature=0.8,
                    top_p=0.9,
                    stream=True,
                ),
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
