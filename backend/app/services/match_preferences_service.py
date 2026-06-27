from datetime import UTC, datetime

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.user import MatchPreferences, User
from app.schemas.match import MatchPreferencesResponse


class MatchPreferencesService:
    async def get_preferences(
        self, db: AsyncSession, user_id: int
    ) -> MatchPreferencesResponse:
        row = await db.scalar(select(MatchPreferences).where(MatchPreferences.user_id == user_id))
        if row is not None:
            return self._to_response(row)

        user = await db.scalar(select(User).where(User.id == user_id))
        if user is None:
            raise ValueError("User not found")

        return MatchPreferencesResponse(
            user_id=user_id,
            min_age=None,
            max_age=None,
            preferred_gender=None,
            preferred_locations=[],
            dealbreakers=[],
            priority_tags=[],
            updated_at=None,
        )

    async def patch_preferences(
        self, db: AsyncSession, user_id: int, payload: dict[str, object]
    ) -> MatchPreferencesResponse:
        existing = await db.scalar(select(MatchPreferences).where(MatchPreferences.user_id == user_id))
        now = datetime.now(UTC)

        if existing is None:
            user = await db.scalar(select(User).where(User.id == user_id))
            if user is None:
                raise ValueError("User not found")
            existing = MatchPreferences(
                user_id=user_id,
                min_age=None,
                max_age=None,
                preferred_gender=None,
                preferred_locations=[],
                dealbreakers=[],
                priority_tags=[],
                created_at=now,
                updated_at=now,
            )
            db.add(existing)

        for field in (
            "min_age",
            "max_age",
            "preferred_gender",
            "preferred_locations",
            "dealbreakers",
            "priority_tags",
        ):
            if field in payload:
                setattr(existing, field, payload[field] if payload[field] is not None else None)
        existing.updated_at = now
        await db.commit()
        return self._to_response(existing)

    @staticmethod
    def _to_response(row: MatchPreferences) -> MatchPreferencesResponse:
        return MatchPreferencesResponse(
            user_id=row.user_id,
            min_age=row.min_age,
            max_age=row.max_age,
            preferred_gender=row.preferred_gender,
            preferred_locations=list(row.preferred_locations or []),
            dealbreakers=list(row.dealbreakers or []),
            priority_tags=list(row.priority_tags or []),
            updated_at=row.updated_at,
        )


match_preferences_service = MatchPreferencesService()
