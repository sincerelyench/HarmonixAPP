from datetime import UTC, datetime

from sqlalchemy import desc, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.match import HeartbeatMessage, Match
from app.models.user import User
from app.schemas.heartbeat import (
    HeartbeatAISuggestionResponse,
    HeartbeatMatchItem,
    HeartbeatMessageItem,
)
from app.services.llm_service import llm_service
from app.utils.logging import get_logger

logger = get_logger(__name__)


class HeartbeatService:
    # D2: intent-specific guidance for the AI toolbox. Each value describes what
    # kind of single Chinese draft the assistant should produce. The assistant is
    # always a sidecar — it writes a copyable draft and never auto-sends.
    _INTENT_INSTRUCTIONS: dict[str, str] = {
        "opening": "开场白：帮用户自然地开启对话，轻松真诚，给对方容易回应的话题。",
        "reply": "回复：基于最近对话，给用户一条得体、推进关系的回复。",
        "repair": "冷场急救：当前对话有点冷场或尴尬，给一条能自然重启交流的话。",
        "check_in": "关心问候：给一条温暖不打扰的关心或问候。",
        "date_idea": "约会建议：结合双方聊到的兴趣，提议一个具体、轻量、好执行的约会点子。",
        "relationship_advice": (
            "关系推进建议：给用户一条把关系往前推进一步的可行建议，"
            "尊重双方节奏，不催促、不承诺结果。"
        ),
    }

    async def list_matches(self, db: AsyncSession, user_id: int) -> list[HeartbeatMatchItem]:
        # Product rule: at most one 心动对象. Prefer users.heartbeat_match_id.
        user = await db.scalar(select(User).where(User.id == user_id))
        pinned_id = user.heartbeat_match_id if user is not None else None
        if pinned_id is not None:
            pinned = await db.scalar(
                select(Match).where(
                    Match.id == pinned_id,
                    Match.status == "heartbeat",
                    (Match.user_low == user_id) | (Match.user_high == user_id),
                )
            )
            rows = [pinned] if pinned is not None else []
        else:
            rows = list(
                await db.scalars(
                    select(Match)
                    .where(Match.status == "heartbeat")
                    .where((Match.user_low == user_id) | (Match.user_high == user_id))
                    .order_by(desc(Match.updated_at))
                    .limit(1)
                )
            )
        items: list[HeartbeatMatchItem] = []
        for match in rows:
            if match is None:
                continue
            peer_id = match.user_high if user_id == match.user_low else match.user_low
            peer = await db.scalar(select(User).where(User.id == peer_id))
            last = await db.scalar(
                select(HeartbeatMessage)
                .where(HeartbeatMessage.match_id == match.id)
                .order_by(desc(HeartbeatMessage.created_at), desc(HeartbeatMessage.id))
                .limit(1)
            )
            items.append(
                HeartbeatMatchItem(
                    match_id=match.id,
                    peer_user_id=peer_id,
                    peer_nickname=peer.nickname if peer else None,
                    status=match.status,
                    last_message=last.content if last else None,
                    last_message_at=last.created_at if last else None,
                )
            )
        return items

    async def list_messages(
        self, db: AsyncSession, match_id: int, user_id: int
    ) -> list[HeartbeatMessageItem]:
        await self._get_authorized_heartbeat_match(db=db, match_id=match_id, user_id=user_id)
        # Mark the other party's previously-unread messages as read now that the
        # current user is viewing the thread. The sender will then see a read receipt.
        marked = await db.execute(
            update(HeartbeatMessage)
            .where(
                HeartbeatMessage.match_id == match_id,
                HeartbeatMessage.sender_user_id != user_id,
                HeartbeatMessage.read_at.is_(None),
            )
            .values(read_at=datetime.now(UTC))
        )
        if marked.rowcount:
            await db.commit()
        rows = await db.scalars(
            select(HeartbeatMessage)
            .where(HeartbeatMessage.match_id == match_id)
            .order_by(HeartbeatMessage.created_at, HeartbeatMessage.id)
        )
        return [self._message_to_item(row) for row in rows]

    async def send_message(
        self, db: AsyncSession, match_id: int, sender_user_id: int, content: str
    ) -> HeartbeatMessageItem:
        await self._get_authorized_heartbeat_match(
            db=db, match_id=match_id, user_id=sender_user_id
        )
        cleaned = content.strip()
        if not cleaned:
            raise ValueError("消息内容不能为空")
        message = HeartbeatMessage(
            match_id=match_id,
            sender_user_id=sender_user_id,
            content=cleaned,
            created_at=datetime.now(UTC),
        )
        db.add(message)
        await db.commit()
        await db.refresh(message)
        return self._message_to_item(message)

    async def suggest_reply(
        self,
        db: AsyncSession,
        match_id: int,
        user_id: int,
        intent: str,
        draft: str | None = None,
    ) -> HeartbeatAISuggestionResponse:
        await self._get_authorized_heartbeat_match(db=db, match_id=match_id, user_id=user_id)
        recent_rows = await db.scalars(
            select(HeartbeatMessage)
            .where(HeartbeatMessage.match_id == match_id)
            .order_by(desc(HeartbeatMessage.created_at), desc(HeartbeatMessage.id))
            .limit(12)
        )
        recent = list(reversed(list(recent_rows)))
        history = "\n".join(
            f"{'我' if row.sender_user_id == user_id else '对方'}: {row.content}"
            for row in recent
        )
        intent_instruction = self._INTENT_INSTRUCTIONS.get(
            intent, self._INTENT_INSTRUCTIONS["reply"]
        )
        prompt = (
            "你是合拍实验室的关系推进辅助。请只给当前用户一条可以复制但不会自动发送的中文建议。"
            "不要假装成对方，不要替用户做决定，不要承诺关系结果。\n"
            f"本次建议类型: {intent_instruction}\n"
            f"用户草稿: {draft or '无'}\n"
            f"最近真实双方消息:\n{history or '暂无'}"
        )
        try:
            suggestion = await llm_service.generate(prompt=prompt, max_tokens=300)
        except Exception as exc:
            logger.warning(
                "heartbeat.suggestion_failed match_id=%s user_id=%s intent=%s error=%s",
                match_id,
                user_id,
                intent,
                exc,
            )
            raise ValueError("AI suggestion unavailable") from exc
        return HeartbeatAISuggestionResponse(
            match_id=match_id,
            intent=intent,
            suggestion=suggestion,
            source="llm_sidecar",
        )

    @staticmethod
    def _message_to_item(row: HeartbeatMessage) -> HeartbeatMessageItem:
        return HeartbeatMessageItem(
            id=row.id,
            match_id=row.match_id,
            sender_user_id=row.sender_user_id,
            content=row.content,
            created_at=row.created_at,
            read_at=row.read_at,
        )

    @staticmethod
    async def _get_authorized_heartbeat_match(
        *, db: AsyncSession, match_id: int, user_id: int
    ) -> Match:
        match = await db.scalar(select(Match).where(Match.id == match_id))
        if match is None:
            raise ValueError("Match not found")
        if user_id not in {match.user_low, match.user_high}:
            raise PermissionError("User is not part of this match")
        if match.status != "heartbeat":
            raise ValueError("Match is not in heartbeat status")
        return match


heartbeat_service = HeartbeatService()
