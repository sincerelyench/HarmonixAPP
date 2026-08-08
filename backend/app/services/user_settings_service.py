from datetime import UTC, datetime

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.user import User, UserSettings
from app.schemas.user import UserSettingsResponse

_BOOL_FIELDS = (
    "notify_new_match",
    "notify_message",
    "notify_system",
    "privacy_discoverable",
    "privacy_show_avatar_to_unmatched",
    "privacy_show_online_status",
    "consent_share_photo",
    "consent_share_avatar",
)


class UserSettingsService:
    async def get_settings(
        self, db: AsyncSession, user_id: int
    ) -> UserSettingsResponse:
        row = await self._get_or_create(db, user_id)
        return self._to_response(row)

    async def patch_settings(
        self, db: AsyncSession, user_id: int, payload: dict[str, object]
    ) -> UserSettingsResponse:
        row = await self._get_or_create(db, user_id, commit=False)
        for field in _BOOL_FIELDS:
            if field in payload and payload[field] is not None:
                setattr(row, field, bool(payload[field]))
        row.updated_at = datetime.now(UTC)
        await db.commit()
        await db.refresh(row)
        return self._to_response(row)

    async def _get_or_create(
        self, db: AsyncSession, user_id: int, commit: bool = True
    ) -> UserSettings:
        row = await db.scalar(
            select(UserSettings).where(UserSettings.user_id == user_id)
        )
        if row is not None:
            return row

        user = await db.scalar(select(User).where(User.id == user_id))
        if user is None:
            raise ValueError("User not found")

        now = datetime.now(UTC)
        row = UserSettings(
            user_id=user_id,
            notify_new_match=True,
            notify_message=True,
            notify_system=True,
            privacy_discoverable=True,
            privacy_show_avatar_to_unmatched=True,
            privacy_show_online_status=True,
            consent_share_photo=False,
            consent_share_avatar=False,
            created_at=now,
            updated_at=now,
        )
        db.add(row)
        if commit:
            await db.commit()
            await db.refresh(row)
        else:
            await db.flush()
        return row

    @staticmethod
    def _to_response(row: UserSettings) -> UserSettingsResponse:
        return UserSettingsResponse(
            user_id=row.user_id,
            notify_new_match=row.notify_new_match,
            notify_message=row.notify_message,
            notify_system=row.notify_system,
            privacy_discoverable=row.privacy_discoverable,
            privacy_show_avatar_to_unmatched=row.privacy_show_avatar_to_unmatched,
            privacy_show_online_status=row.privacy_show_online_status,
            consent_share_photo=bool(getattr(row, "consent_share_photo", False)),
            consent_share_avatar=bool(getattr(row, "consent_share_avatar", False)),
            updated_at=row.updated_at,
        )


user_settings_service = UserSettingsService()
