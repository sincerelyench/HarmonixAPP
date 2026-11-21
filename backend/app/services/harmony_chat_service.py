"""合拍 chat requests. Real user messages only — no peer impersonation."""

from datetime import UTC, datetime

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.match import HarmonyMessage, Match
from app.services.harmony_rules import HARMONY_CHAT_STATUSES


class HarmonyChatService:
    async def request_chat(
        self, db: AsyncSession, match_id: int, user_id: int
    ) -> Match:
        match = await self._load_match(db, match_id, user_id)
        self._assert_harmony_stage(match)
        if user_id == match.user_low:
            match.chat_requested_by_low = True
        else:
            match.chat_requested_by_high = True
        match.updated_at = datetime.now(UTC)
        await db.commit()
        return match

    async def list_messages(
        self, db: AsyncSession, match_id: int, user_id: int
    ) -> list[HarmonyMessage]:
        match = await self._load_match(db, match_id, user_id)
        self._assert_can_read(match)
        rows = await db.scalars(
            select(HarmonyMessage)
            .where(HarmonyMessage.match_id == match_id)
            .order_by(HarmonyMessage.created_at.asc(), HarmonyMessage.id.asc())
        )
        return list(rows)

    async def send_message(
        self, db: AsyncSession, match_id: int, user_id: int, content: str
    ) -> HarmonyMessage:
        match = await self._load_match(db, match_id, user_id)
        self._assert_can_read(match)
        text = content.strip()
        if not text:
            raise ValueError("消息不能为空")
        if len(text) > 2000:
            raise ValueError("消息过长")
        row = HarmonyMessage(
            match_id=match_id,
            sender_user_id=user_id,
            content=text,
            created_at=datetime.now(UTC),
        )
        db.add(row)
        await db.commit()
        return row

    @staticmethod
    def chat_open(match: Match) -> bool:
        return bool(match.chat_requested_by_low or match.chat_requested_by_high)

    async def _load_match(self, db: AsyncSession, match_id: int, user_id: int) -> Match:
        match = await db.scalar(select(Match).where(Match.id == match_id))
        if match is None:
            raise ValueError("找不到这段合拍")
        if user_id not in {match.user_low, match.user_high}:
            raise PermissionError("你不在这段合拍里")
        return match

    @staticmethod
    def _assert_harmony_stage(match: Match) -> None:
        if match.status not in HARMONY_CHAT_STATUSES:
            raise ValueError("只有合拍阶段可以申请聊天。心动中请使用心动对话。")

    def _assert_can_read(self, match: Match) -> None:
        self._assert_harmony_stage(match)
        if not self.chat_open(match):
            raise ValueError("请先申请聊天")


harmony_chat_service = HarmonyChatService()
