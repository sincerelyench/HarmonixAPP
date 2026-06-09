import asyncio
from datetime import UTC, datetime
from io import BytesIO
from uuid import uuid4

from minio import Minio
from minio.error import S3Error
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import get_settings
from app.models.user import User
from app.models.verification import UserDocument
from app.schemas.verification import VerificationStatusItem

settings = get_settings()


class VerificationService:
    def __init__(self) -> None:
        self._client = Minio(
            endpoint=settings.minio_endpoint,
            access_key=settings.minio_access_key,
            secret_key=settings.minio_secret_key,
            secure=settings.minio_secure,
        )
        # R-M4: Cache the bucket-exists check so it runs at most once per process
        # instead of on every upload call.
        self._bucket_ready: bool = False

    def _ensure_bucket(self) -> None:
        # R-M4: Skip if already confirmed ready in this process lifetime.
        if self._bucket_ready:
            return
        found = self._client.bucket_exists(settings.minio_bucket)
        if not found:
            self._client.make_bucket(settings.minio_bucket)
        self._bucket_ready = True

    async def upload_document(
        self,
        db: AsyncSession,
        user_id: int,
        doc_type: str,
        filename: str,
        content_type: str,
        payload: bytes,
    ) -> UserDocument:
        user = await db.scalar(select(User).where(User.id == user_id))
        if user is None:
            raise ValueError("User not found")

        object_name = f"{user_id}/{doc_type}/{uuid4().hex}-{filename}"
        file_url = await self._upload_to_minio(
            object_name=object_name,
            payload=payload,
            content_type=content_type,
        )

        now = datetime.now(UTC)
        doc = UserDocument(
            user_id=user_id,
            doc_type=doc_type,
            file_url=file_url,
            status="pending",
            reviewer_note=None,
            created_at=now,
            updated_at=now,
        )
        db.add(doc)
        await db.commit()
        await db.refresh(doc)
        return doc

    async def upload_avatar(
        self,
        db: AsyncSession,
        user_id: int,
        filename: str,
        content_type: str,
        payload: bytes,
    ) -> str:
        """Store an avatar image in object storage and persist its URL on the user."""
        user = await db.scalar(select(User).where(User.id == user_id))
        if user is None:
            raise ValueError("User not found")

        object_name = f"{user_id}/avatar/{uuid4().hex}-{filename}"
        file_url = await self._upload_to_minio(
            object_name=object_name,
            payload=payload,
            content_type=content_type,
        )

        user.avatar_url = file_url
        user.updated_at = datetime.now(UTC)
        await db.commit()
        await db.refresh(user)
        return file_url

    async def get_status(
        self, db: AsyncSession, user_id: int
    ) -> list[VerificationStatusItem]:
        user = await db.scalar(select(User).where(User.id == user_id))
        if user is None:
            raise ValueError("User not found")

        rows = await db.scalars(
            select(UserDocument)
            .where(UserDocument.user_id == user_id)
            .order_by(UserDocument.updated_at.desc())
        )
        results = [
            VerificationStatusItem(
                doc_type=row.doc_type,
                status=row.status,
                reviewer_note=row.reviewer_note,
                updated_at=row.updated_at.isoformat() if row.updated_at else None,
            )
            for row in rows
        ]
        return results

    async def review_document(
        self,
        db: AsyncSession,
        doc_id: int,
        status: str,
        reviewer_note: str | None,
    ) -> UserDocument:
        doc = await db.scalar(select(UserDocument).where(UserDocument.id == doc_id))
        if doc is None:
            raise ValueError("Document not found")

        doc.status = status
        doc.reviewer_note = reviewer_note
        doc.updated_at = datetime.now(UTC)
        await db.commit()
        await db.refresh(doc)
        return doc

    async def _upload_to_minio(
        self, object_name: str, payload: bytes, content_type: str
    ) -> str:
        # R-C4: MinIO SDK uses synchronous blocking I/O; wrap in asyncio.to_thread
        # so it does not block the entire asyncio event loop.
        try:
            await asyncio.to_thread(
                self._sync_upload, object_name, payload, content_type
            )
        except S3Error as exc:
            raise ValueError(f"MinIO upload failed: {exc.code}") from exc

        scheme = "https" if settings.minio_secure else "http"
        return f"{scheme}://{settings.minio_endpoint}/{settings.minio_bucket}/{object_name}"

    def _sync_upload(self, object_name: str, payload: bytes, content_type: str) -> None:
        """Perform the synchronous MinIO operations (bucket check + put_object)."""
        self._ensure_bucket()
        self._client.put_object(
            bucket_name=settings.minio_bucket,
            object_name=object_name,
            data=BytesIO(payload),
            length=len(payload),
            content_type=content_type,
        )


verification_service = VerificationService()
