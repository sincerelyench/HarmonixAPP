"""Persistence + service layer for V1.1 field-level profile coverage."""

from __future__ import annotations

from datetime import UTC, datetime
from typing import Any

from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.profile_field import (
    UserProfileConsent,
    UserProfileField,
    UserProfileFieldEvent,
)
from app.schemas.profile_field import (
    ConsentUpdateRequest,
    CoverageUpdate,
    FieldUpdateRequest,
    ProfileTurnOutput,
)
from app.services.profile_fields import (
    CONSENT_SCOPES,
    build_coverage_matrix,
    check_inference_guard,
    get_field_meta,
    list_entry_topics,
    normalize_field_value,
    safe_match_context,
    select_next_question,
    validate_consent_scope,
    validate_source_type,
    validate_status,
    validate_visibility,
)


def _now() -> datetime:
    return datetime.now(UTC)


def _serialize_row(row: UserProfileField) -> dict[str, Any]:
    return {
        "field_key": row.field_key,
        "profile_layer": row.profile_layer,
        "value": row.value,
        "status": row.status,
        "source_type": row.source_type,
        "evidence_turn_ids": list(row.evidence_turn_ids or []),
        "consent_scope": list(row.consent_scope or []),
        "visibility": row.visibility,
        "updated_at": row.updated_at,
        "created_at": row.created_at,
    }


def _serialize_consent(row: UserProfileConsent | None, user_id: int) -> dict[str, Any]:
    if row is None:
        return {
            "user_id": user_id,
            "allowed_scopes": list(CONSENT_SCOPES),
            "revoked_scopes": [],
            "ai_processing_allowed": True,
            "updated_at": None,
        }
    return {
        "user_id": row.user_id,
        "allowed_scopes": list(row.allowed_scopes or []),
        "revoked_scopes": list(row.revoked_scopes or []),
        "ai_processing_allowed": bool(row.ai_processing_allowed),
        "updated_at": row.updated_at,
    }


class ProfileFieldService:
    async def _get_consent_row(
        self, db: AsyncSession, user_id: int, *, create: bool = False
    ) -> UserProfileConsent | None:
        row = await db.get(UserProfileConsent, user_id)
        if row is None and create:
            row = UserProfileConsent(
                user_id=user_id,
                allowed_scopes=list(CONSENT_SCOPES),
                revoked_scopes=[],
                ai_processing_allowed=True,
                updated_at=_now(),
            )
            db.add(row)
            await db.flush()
        return row

    async def get_consent(self, db: AsyncSession, user_id: int) -> dict[str, Any]:
        row = await self._get_consent_row(db, user_id)
        return _serialize_consent(row, user_id)

    async def update_consent(
        self, db: AsyncSession, user_id: int, payload: ConsentUpdateRequest
    ) -> dict[str, Any]:
        row = await self._get_consent_row(db, user_id, create=True)
        assert row is not None
        allowed = list(row.allowed_scopes or list(CONSENT_SCOPES))
        revoked = list(row.revoked_scopes or [])

        if payload.allowed_scopes is not None:
            allowed = validate_consent_scope(payload.allowed_scopes)
        for scope in validate_consent_scope(payload.add_scopes):
            if scope not in allowed:
                allowed.append(scope)
            if scope in revoked:
                revoked.remove(scope)
        for scope in validate_consent_scope(payload.remove_scopes):
            if scope in allowed:
                allowed.remove(scope)
            if scope not in revoked:
                revoked.append(scope)
        if payload.ai_processing_allowed is not None:
            row.ai_processing_allowed = payload.ai_processing_allowed
        row.allowed_scopes = allowed
        row.revoked_scopes = revoked
        row.updated_at = _now()
        await db.commit()
        return _serialize_consent(row, user_id)

    async def revoke_scopes(
        self, db: AsyncSession, user_id: int, scopes: list[str] | None = None
    ) -> dict[str, Any]:
        revoke = validate_consent_scope(scopes) if scopes else list(CONSENT_SCOPES)
        row = await self._get_consent_row(db, user_id, create=True)
        assert row is not None
        allowed = [s for s in (row.allowed_scopes or list(CONSENT_SCOPES)) if s not in revoke]
        revoked = list(row.revoked_scopes or [])
        for scope in revoke:
            if scope not in revoked:
                revoked.append(scope)
        row.allowed_scopes = allowed
        row.revoked_scopes = revoked
        row.updated_at = _now()

        # Immediately strip revoked scopes from persisted fields so any consumer
        # (including matching) sees the withdrawal without a cache flush.
        rows = list(
            (
                await db.scalars(
                    select(UserProfileField).where(UserProfileField.user_id == user_id)
                )
            ).all()
        )
        now = _now()
        for field_row in rows:
            scopes_now = list(field_row.consent_scope or [])
            updated = [s for s in scopes_now if s not in revoke]
            if updated != scopes_now:
                db.add(
                    UserProfileFieldEvent(
                        user_id=user_id,
                        field_key=field_row.field_key,
                        event_type="consent_revoked",
                        old_value=None,
                        new_value=None,
                        old_status=field_row.status,
                        new_status=field_row.status,
                        source_type=field_row.source_type,
                        evidence_turn_ids=[],
                        actor="user",
                        note=f"撤回授权范围: {', '.join(revoke)}",
                        created_at=now,
                    )
                )
                field_row.consent_scope = updated
                field_row.updated_at = now
        await db.commit()
        return _serialize_consent(row, user_id)

    async def get_stored_fields(
        self, db: AsyncSession, user_id: int
    ) -> dict[str, dict[str, Any]]:
        rows = list(
            (
                await db.scalars(
                    select(UserProfileField).where(UserProfileField.user_id == user_id)
                )
            ).all()
        )
        return {row.field_key: _serialize_row(row) for row in rows}

    async def get_matrix(
        self,
        db: AsyncSession,
        user_id: int,
        *,
        entry_key: str | None = None,
    ) -> dict[str, Any]:
        stored = await self.get_stored_fields(db, user_id)
        matrix = build_coverage_matrix(stored)
        matrix["user_id"] = user_id
        matrix["entry_topics"] = list_entry_topics()
        matrix["next_question"] = select_next_question(stored, entry_key=entry_key)
        return matrix

    async def _write_event(
        self,
        db: AsyncSession,
        *,
        user_id: int,
        field_key: str,
        event_type: str,
        old_row: dict[str, Any] | None,
        new_value: Any,
        new_status: str | None,
        source_type: str | None,
        evidence_turn_ids: list[str],
        actor: str = "user",
        session_id: str | None = None,
        note: str | None = None,
    ) -> None:
        db.add(
            UserProfileFieldEvent(
                user_id=user_id,
                field_key=field_key,
                event_type=event_type,
                old_value=(old_row or {}).get("value"),
                new_value=new_value,
                old_status=(old_row or {}).get("status"),
                new_status=new_status,
                source_type=source_type,
                evidence_turn_ids=list(evidence_turn_ids or []),
                actor=actor,
                session_id=session_id,
                note=note,
                created_at=_now(),
            )
        )

    async def update_field(
        self,
        db: AsyncSession,
        user_id: int,
        field_key: str,
        payload: FieldUpdateRequest,
    ) -> dict[str, Any]:
        meta = get_field_meta(field_key)
        row = await db.scalar(
            select(UserProfileField).where(
                UserProfileField.user_id == user_id,
                UserProfileField.field_key == field_key,
            )
        )
        old = _serialize_row(row) if row else None
        now = _now()

        if payload.action == "delete":
            if row is not None:
                await db.delete(row)
                await self._write_event(
                    db,
                    user_id=user_id,
                    field_key=field_key,
                    event_type="deleted",
                    old_row=old,
                    new_value=None,
                    new_status=None,
                    source_type=None,
                    evidence_turn_ids=[],
                    actor="user",
                    note=payload.note or "用户删除字段",
                )
            await db.commit()
            return {"field_key": field_key, "deleted": True}

        if row is None:
            status_default = {
                "skip": "skipped",
                "not_applicable": "not_applicable",
                "dispute": "disputed",
                "set": "candidate",
                "confirm": "confirmed",
                "correct": "confirmed",
            }[payload.action]
            consent = await self._get_consent_row(db, user_id)
            default_scope = list(meta.get("default_consent_scope") or ["onboarding"])
            if consent is not None:
                allowed = list(consent.allowed_scopes or [])
                default_scope = [s for s in default_scope if s in allowed] or default_scope
            row = UserProfileField(
                user_id=user_id,
                field_key=field_key,
                profile_layer=meta["profile_layer"],
                value=None,
                status=status_default,
                source_type=payload.source_type or ("C" if payload.action in {"confirm", "correct"} else "D"),
                evidence_turn_ids=list(payload.evidence_turn_ids or []),
                consent_scope=payload.consent_scope
                if payload.consent_scope is not None
                else default_scope,
                visibility=payload.visibility or meta.get("visibility") or "match_summary",
                created_at=now,
                updated_at=now,
            )
            db.add(row)

        status_map = {
            "set": "candidate",
            "confirm": "confirmed",
            "correct": "confirmed",
            "skip": "skipped",
            "not_applicable": "not_applicable",
            "dispute": "disputed",
        }
        new_status = status_map[payload.action]
        validate_status(new_status)

        if payload.action in {"set", "confirm", "correct"}:
            raw_value = payload.value if payload.value is not None else (old or {}).get("value")
            if raw_value is None:
                from app.services.profile_fields import ProfileFieldValidationError

                raise ProfileFieldValidationError(f"{field_key} 需要提供 value", field_key=field_key)
            value = normalize_field_value(field_key, raw_value)
            check_inference_guard(field_key)
        else:
            value = None

        source_type = payload.source_type or (
            "C"
            if payload.action in {"confirm", "correct"}
            else ("D+C" if payload.action == "confirm" else row.source_type or "D")
        )
        validate_source_type(source_type)

        row.status = new_status
        row.value = value
        row.source_type = source_type
        if payload.evidence_turn_ids:
            row.evidence_turn_ids = list(payload.evidence_turn_ids)
        if payload.consent_scope is not None:
            row.consent_scope = validate_consent_scope(payload.consent_scope)
        elif not row.consent_scope:
            row.consent_scope = list(meta.get("default_consent_scope") or ["onboarding"])
        if payload.visibility is not None:
            row.visibility = validate_visibility(payload.visibility)
        elif not row.visibility:
            row.visibility = meta.get("visibility") or "match_summary"
        row.updated_at = now

        event_type = {
            "set": "candidate_set",
            "confirm": "confirmed",
            "correct": "corrected",
            "skip": "skipped",
            "not_applicable": "not_applicable",
            "dispute": "disputed",
        }[payload.action]
        if payload.action == "correct" and old and old.get("value") != value:
            event_type = "corrected"

        await self._write_event(
            db,
            user_id=user_id,
            field_key=field_key,
            event_type=event_type,
            old_row=old,
            new_value=value,
            new_status=new_status,
            source_type=source_type,
            evidence_turn_ids=list(payload.evidence_turn_ids or []),
            actor="user",
            note=payload.note,
        )
        await db.commit()
        return _serialize_row(row)

    async def apply_turn_output(
        self,
        db: AsyncSession,
        user_id: int,
        output: ProfileTurnOutput,
        *,
        session_id: str | None = None,
        entry_key: str | None = None,
        effective_scopes: list[str] | None = None,
        allow_sensitive: bool = True,
    ) -> dict[str, Any]:
        """Validate authorization and persist field updates atomically.

        Safety-flagged turns and unknown/invalid fields never write profile data.
        """
        if output.safety_flag:
            return {"applied": False, "discarded_reason": "safety", "updated_fields": []}

        consent = await self._get_consent_row(db, user_id)
        user_allowed = (
            set(consent.allowed_scopes or [])
            if consent is not None
            else set(CONSENT_SCOPES)
        )
        scope_ceiling = user_allowed if effective_scopes is None else (user_allowed & set(effective_scopes))
        stored_rows = list(
            (
                await db.scalars(
                    select(UserProfileField).where(UserProfileField.user_id == user_id)
                )
            ).all()
        )
        stored = {row.field_key: row for row in stored_rows}
        now = _now()

        combined: dict[str, CoverageUpdate] = {}
        for update in output.coverage_updates:
            combined[update.field_key] = update
        for signal in output.candidate_signals:
            if signal.field_key in combined:
                continue
            combined[signal.field_key] = CoverageUpdate(
                field_key=signal.field_key,
                value=signal.value,
                status="candidate",
                source_type=signal.source_type,
                evidence_turn_ids=signal.evidence_turn_ids,
                evidence_text=signal.evidence_text,
                inferred_from=signal.inferred_from,
                note=signal.reason,
            )

        updated_fields: list[str] = []
        for field_key, update in combined.items():
            meta = get_field_meta(field_key)
            existing = stored.get(field_key)
            existing_dict = _serialize_row(existing) if existing else None

            # Reject protection: skipped / not_applicable fields cannot be auto-filled.
            if existing is not None and existing.status in {"skipped", "not_applicable"}:
                continue
            # Do not downgrade an already confirmed field from a candidate signal.
            if existing is not None and existing.status == "confirmed" and update.status == "candidate":
                continue
            if meta.get("sensitive") and not allow_sensitive:
                continue

            scopes = (
                list(update.consent_scope)
                if update.consent_scope is not None
                else list(
                    (existing.consent_scope if existing else None)
                    or meta.get("default_consent_scope")
                    or ["onboarding"]
                )
            )
            scopes = [s for s in scopes if s in scope_ceiling]
            if not scopes and update.status not in {"skipped", "not_applicable", "disputed"}:
                # Field-level sharing scope is narrower than user's consent;
                # keep onboarding-only data when onboarding is allowed.
                if "onboarding" in scope_ceiling:
                    scopes = ["onboarding"]
                else:
                    continue

            visibility = update.visibility or (
                existing.visibility if existing else None
            ) or meta.get("visibility") or "match_summary"
            validate_visibility(visibility)

            if existing is None:
                existing = UserProfileField(
                    user_id=user_id,
                    field_key=field_key,
                    profile_layer=meta["profile_layer"],
                    value=None,
                    status="unknown",
                    source_type=update.source_type,
                    evidence_turn_ids=[],
                    consent_scope=scopes,
                    visibility=visibility,
                    created_at=now,
                    updated_at=now,
                )
                db.add(existing)
                stored[field_key] = existing

            old_status = existing.status
            old_value = existing.value
            existing.profile_layer = meta["profile_layer"]
            existing.status = update.status
            existing.value = update.value
            existing.source_type = update.source_type
            if update.evidence_turn_ids:
                # Merge evidence ids so multi-turn history remains queryable.
                merged = list(existing.evidence_turn_ids or [])
                for turn_id in update.evidence_turn_ids:
                    if turn_id not in merged:
                        merged.append(turn_id)
                existing.evidence_turn_ids = merged
            existing.consent_scope = scopes
            existing.visibility = visibility
            existing.updated_at = now
            updated_fields.append(field_key)

            event_type = {
                "candidate": "extracted",
                "confirmed": "confirmed",
                "disputed": "disputed",
                "skipped": "skipped",
                "not_applicable": "not_applicable",
                "unknown": "cleared",
            }.get(update.status, update.status)
            if old_status == "confirmed" and update.status == "confirmed" and old_value != update.value:
                event_type = "corrected"
            elif old_status == "candidate" and update.status == "confirmed":
                event_type = "confirmed"
            await self._write_event(
                db,
                user_id=user_id,
                field_key=field_key,
                event_type=event_type,
                old_row=existing_dict,
                new_value=update.value,
                new_status=update.status,
                source_type=update.source_type,
                evidence_turn_ids=update.evidence_turn_ids,
                actor="ai" if update.source_type.startswith("D") else "user",
                session_id=session_id,
                note=update.note,
            )

        await db.commit()
        return {
            "applied": True,
            "discarded_reason": None,
            "updated_fields": updated_fields,
        }

    async def delete_all(self, db: AsyncSession, user_id: int) -> dict[str, Any]:
        fields_result = await db.execute(
            delete(UserProfileField).where(UserProfileField.user_id == user_id)
        )
        events_result = await db.execute(
            delete(UserProfileFieldEvent).where(UserProfileFieldEvent.user_id == user_id)
        )
        await db.commit()
        return {
            "user_id": user_id,
            "deleted_fields": fields_result.rowcount or 0,
            "deleted_events": events_result.rowcount or 0,
        }

    async def get_matchable_context(
        self, db: AsyncSession, user_id: int
    ) -> dict[str, Any]:
        consent = await self._get_consent_row(db, user_id)
        allowed = (
            list(consent.allowed_scopes or [])
            if consent is not None
            else list(CONSENT_SCOPES)
        )
        stored = await self.get_stored_fields(db, user_id)
        context = safe_match_context(stored, allowed_user_scopes=allowed)
        return {
            "user_id": user_id,
            "usable_fields": context["usable_fields"],
            "unknown_fields": context["unknown_fields"],
            "rules": context["rules"],
        }

    async def list_events(
        self, db: AsyncSession, user_id: int, field_key: str | None = None
    ) -> list[dict[str, Any]]:
        stmt = select(UserProfileFieldEvent).where(UserProfileFieldEvent.user_id == user_id)
        if field_key:
            stmt = stmt.where(UserProfileFieldEvent.field_key == field_key)
        rows = list(
            (
                await db.scalars(
                    stmt.order_by(UserProfileFieldEvent.created_at.desc()).limit(200)
                )
            ).all()
        )
        return [
            {
                "id": row.id,
                "field_key": row.field_key,
                "event_type": row.event_type,
                "old_value": row.old_value,
                "new_value": row.new_value,
                "old_status": row.old_status,
                "new_status": row.new_status,
                "source_type": row.source_type,
                "evidence_turn_ids": row.evidence_turn_ids or [],
                "actor": row.actor,
                "session_id": row.session_id,
                "note": row.note,
                "created_at": row.created_at,
            }
            for row in rows
        ]


profile_field_service = ProfileFieldService()
