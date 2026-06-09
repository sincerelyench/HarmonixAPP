from datetime import UTC, datetime

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.user import User, UserRelationshipProfile, UserTrait
from app.schemas.user import RelationshipProfileResponse


class RelationshipProfileService:
    async def get_profile(
        self, db: AsyncSession, user_id: int
    ) -> RelationshipProfileResponse:
        row = await db.scalar(
            select(UserRelationshipProfile).where(UserRelationshipProfile.user_id == user_id)
        )
        if row is not None:
            return self._to_response(row)

        user = await db.scalar(select(User).where(User.id == user_id))
        if user is None:
            raise ValueError("User not found")

        traits = await db.scalars(select(UserTrait).where(UserTrait.user_id == user_id))
        return self._derive_from_traits(user_id=user_id, traits=list(traits))

    async def patch_profile(
        self, db: AsyncSession, user_id: int, payload: dict[str, object]
    ) -> RelationshipProfileResponse:
        existing = await db.scalar(
            select(UserRelationshipProfile).where(UserRelationshipProfile.user_id == user_id)
        )
        now = datetime.now(UTC)

        if existing is None:
            user = await db.scalar(select(User).where(User.id == user_id))
            if user is None:
                raise ValueError("User not found")
            existing = UserRelationshipProfile(
                user_id=user_id,
                self_profile=[],
                ideal_partner_profile=[],
                relationship_priorities=[],
                growth_plan=[],
                source="user_edit",
                created_at=now,
                updated_at=now,
            )
            db.add(existing)

        for field in (
            "self_profile",
            "ideal_partner_profile",
            "relationship_priorities",
            "growth_plan",
        ):
            if field in payload:
                setattr(existing, field, payload[field] or [])
        existing.source = "user_edit"
        existing.updated_at = now
        await db.commit()
        return self._to_response(existing)

    @staticmethod
    def _to_response(row: UserRelationshipProfile) -> RelationshipProfileResponse:
        return RelationshipProfileResponse(
            user_id=row.user_id,
            self_profile=list(row.self_profile or []),
            ideal_partner_profile=list(row.ideal_partner_profile or []),
            relationship_priorities=list(row.relationship_priorities or []),
            growth_plan=list(row.growth_plan or []),
            source=row.source,
            updated_at=row.updated_at,
        )

    @staticmethod
    def _derive_from_traits(
        *, user_id: int, traits: list[UserTrait]
    ) -> RelationshipProfileResponse:
        by_key = {trait.trait_key: trait for trait in traits}

        def text_for(key: str) -> str | None:
            trait = by_key.get(key)
            if trait is None:
                return None
            if trait.trait_text:
                return str(trait.trait_text)
            if trait.trait_value is not None:
                return f"{trait.trait_value:.2f}"
            return None

        self_profile = [
            value
            for value in [
                text_for("attachment_style"),
                text_for("communication_style"),
                text_for("values"),
            ]
            if value
        ]
        ideal_partner_profile = [
            value for value in [text_for("family_vision"), text_for("love_language")] if value
        ]
        relationship_priorities = [
            value
            for value in [text_for("marriage_priority"), text_for("financial_attitude")]
            if value
        ]
        growth_plan = [
            value for value in [text_for("conflict_style"), text_for("lifestyle")] if value
        ]
        return RelationshipProfileResponse(
            user_id=user_id,
            self_profile=self_profile,
            ideal_partner_profile=ideal_partner_profile,
            relationship_priorities=relationship_priorities,
            growth_plan=growth_plan,
            source="derived",
            updated_at=None,
        )


relationship_profile_service = RelationshipProfileService()
