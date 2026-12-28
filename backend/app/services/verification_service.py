import asyncio
import logging
from datetime import UTC, datetime, timedelta
from typing import Any, cast
from io import BytesIO
from urllib.parse import urlparse
from uuid import uuid4

from minio import Minio
from minio.error import S3Error
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import get_settings
from app.models.user import User
from app.models.verification import UserDocument
from app.schemas.verification import VerificationStatusItem
from app.services.face_compare import MATCHED_NOTE, compare_person

logger = logging.getLogger(__name__)
settings = get_settings()

# Doc types stored in the private COS bucket (when configured).
_PRIVATE_DOC_TYPES = frozenset({
    "id_card",
    "id_face",
    "degree",
    "salary",
    "video",
    "photo_liveness",
    "work_wecom",
    "work_badge",
    "work_social_security",
    "property_certificate",
    "appearance",
    "vehicle_license",
    "education_chsi",
    "education_chsi_code",
    "marriage",
    "income_tax_record",
    "income_tax_detail",
})
# Public-facing materials (avatars + profile photos) stay on the default bucket / CDN.
_PUBLIC_DOC_TYPES = frozenset({"photo"})
PHOTO_MIN = 1
PHOTO_MAX = 15

_COS_REF_PREFIX = "cos://"


def cos_configured() -> bool:
    """True when both COS credentials are present — prefer COS over MinIO."""
    return bool(settings.cos_secret_id.strip() and settings.cos_secret_key.strip())


class VerificationService:
    def __init__(self) -> None:
        self._minio: Minio | None = None
        self._cos_client = None
        self._bucket_ready: bool = False
        self._cos_buckets_ready: set[str] = set()

    @property
    def uses_cos(self) -> bool:
        return cos_configured()

    def _get_minio(self) -> Minio:
        if self._minio is None:
            self._minio = Minio(
                endpoint=settings.minio_endpoint,
                access_key=settings.minio_access_key,
                secret_key=settings.minio_secret_key,
                secure=settings.minio_secure,
            )
        return self._minio

    def _get_cos(self):
        if self._cos_client is None:
            # Lazy import so local/dev without the SDK still boots on MinIO-only.
            from qcloud_cos import CosConfig, CosS3Client

            conf = CosConfig(
                Region=settings.cos_region,
                SecretId=settings.cos_secret_id,
                SecretKey=settings.cos_secret_key,
                Scheme=settings.cos_scheme or "https",
            )
            self._cos_client = CosS3Client(conf)
        return self._cos_client

    def _ensure_minio_bucket(self) -> None:
        if self._bucket_ready:
            return
        client = self._get_minio()
        found = client.bucket_exists(settings.minio_bucket)
        if not found:
            client.make_bucket(settings.minio_bucket)
        self._bucket_ready = True

    def _ensure_cos_bucket(self, bucket: str) -> None:
        if bucket in self._cos_buckets_ready:
            return
        client = self._get_cos()
        try:
            client.head_bucket(Bucket=bucket)
        except Exception:
            # Bucket creation may require console permissions; log and continue —
            # put_object will surface a clearer error if the bucket truly missing.
            logger.warning("verification.cos_head_bucket_failed bucket=%s", bucket)
        self._cos_buckets_ready.add(bucket)

    def _cos_bucket_for(self, doc_type: str | None, *, is_avatar: bool = False) -> str:
        if (
            not is_avatar
            and doc_type in _PRIVATE_DOC_TYPES
            and settings.cos_private_bucket.strip()
        ):
            return settings.cos_private_bucket.strip()
        return settings.cos_bucket

    def _is_private_ref(self, doc_type: str | None, file_url: str) -> bool:
        if file_url.startswith(_COS_REF_PREFIX):
            return True
        if doc_type in _PRIVATE_DOC_TYPES and settings.cos_private_bucket.strip():
            return True
        return False

    def _public_cos_url(self, bucket: str, object_name: str) -> str:
        cdn = settings.cos_cdn_domain.strip().rstrip("/")
        if cdn:
            if not cdn.startswith("http"):
                cdn = f"{settings.cos_scheme}://{cdn}"
            return f"{cdn}/{object_name}"
        scheme = settings.cos_scheme or "https"
        return f"{scheme}://{bucket}.cos.{settings.cos_region}.myqcloud.com/{object_name}"

    def _cos_ref(self, bucket: str, object_name: str) -> str:
        return f"{_COS_REF_PREFIX}{bucket}/{object_name}"

    @staticmethod
    def parse_storage_ref(file_url: str) -> tuple[str, str, str]:
        """Return (backend, bucket_or_empty, object_key) for a stored file_url.

        backend is one of: ``cos``, ``minio``, ``http``.
        """
        if file_url.startswith(_COS_REF_PREFIX):
            rest = file_url[len(_COS_REF_PREFIX) :]
            bucket, _, key = rest.partition("/")
            return "cos", bucket, key

        parsed = urlparse(file_url)
        host = (parsed.hostname or "").lower()
        path = parsed.path.lstrip("/")

        # Virtual-hosted COS: {bucket}.cos.{region}.myqcloud.com/{key}
        if ".cos." in host and host.endswith(".myqcloud.com"):
            bucket = host.split(".cos.", 1)[0]
            return "cos", bucket, path

        # Path-style MinIO: {endpoint}/{bucket}/{key}
        if path and "/" in path:
            bucket, _, key = path.partition("/")
            return "minio", bucket, key

        return "http", "", file_url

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

        if doc_type == "photo":
            existing_photos = await db.scalar(
                select(func.count())
                .select_from(UserDocument)
                .where(
                    UserDocument.user_id == user_id,
                    UserDocument.doc_type == "photo",
                    UserDocument.status != "rejected",
                )
            )
            if int(existing_photos or 0) >= PHOTO_MAX:
                raise ValueError(f"照片最多 {PHOTO_MAX} 张")

        object_name = f"{user_id}/{doc_type}/{uuid4().hex}-{filename}"
        file_url = await self._upload_object(
            object_name=object_name,
            payload=payload,
            content_type=content_type,
            doc_type=doc_type,
            is_avatar=False,
        )

        person_photo = doc_type in {"photo", "photo_liveness"}
        auto_approve = self._auto_approve_enabled() and not person_photo
        now = datetime.now(UTC)
        doc = UserDocument(
            user_id=user_id,
            doc_type=doc_type,
            file_url=file_url,
            status="approved" if auto_approve else "pending",
            reviewer_note="演示环境自动通过" if auto_approve else None,
            created_at=now,
            updated_at=now,
        )
        db.add(doc)
        if auto_approve:
            user.verification_status = "verified"
            user.updated_at = now
        await db.commit()
        await db.refresh(doc)
        if person_photo:
            await self._record_person_comparison(db, user_id)
            await db.refresh(doc)
        return doc

    @staticmethod
    def _auto_approve_enabled() -> bool:
        # Explicit opt-in only. Development used to mark uploads 已通过 with no reviewer.
        return bool(settings.verification_auto_approve)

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
        file_url = await self._upload_object(
            object_name=object_name,
            payload=payload,
            content_type=content_type,
            doc_type=None,
            is_avatar=True,
        )

        user.avatar_url = file_url
        user.updated_at = datetime.now(UTC)
        await db.commit()
        await db.refresh(user)
        return file_url

    async def upload_public_image(
        self,
        *,
        user_id: int,
        folder: str,
        filename: str,
        content_type: str,
        payload: bytes,
    ) -> str:
        """Store a public image under `{user_id}/{folder}/…` (avatar-style CDN URL).

        Used for non-verification assets such as ideal-girlfriend reference photos.
        Does not write `users.avatar_url` or `user_documents`.
        """
        safe_folder = (folder or "misc").strip().strip("/") or "misc"
        object_name = f"{user_id}/{safe_folder}/{uuid4().hex}-{filename}"
        return await self._upload_object(
            object_name=object_name,
            payload=payload,
            content_type=content_type,
            doc_type=None,
            is_avatar=True,
        )

    async def read_object_bytes(self, file_url: str) -> bytes:
        backend, bucket, key = self.parse_storage_ref(file_url)
        try:
            if backend == "minio":
                def _read_minio() -> bytes:
                    client = self._get_minio()
                    resp = client.get_object(bucket or settings.minio_bucket, key)
                    try:
                        return resp.read()
                    finally:
                        resp.close()
                        resp.release_conn()

                return await asyncio.to_thread(_read_minio)
            if backend == "cos":
                def _read_cos() -> bytes:
                    client = self._get_cos()
                    resp = client.get_object(Bucket=bucket, Key=key)
                    body = resp["Body"]
                    raw = body.get_raw_stream().read() if hasattr(body, "get_raw_stream") else body.read()
                    return bytes(raw)

                return await asyncio.to_thread(_read_cos)
        except Exception:
            logger.warning("verification.read_object_failed")
            return b""
        return b""

    async def _record_person_comparison(self, db: AsyncSession, user_id: int) -> None:
        rows = list(
            await db.scalars(
                select(UserDocument).where(
                    UserDocument.user_id == user_id,
                    UserDocument.doc_type.in_(["photo", "photo_liveness"]),
                    UserDocument.status != "rejected",
                )
            )
        )
        photos = [row for row in rows if row.doc_type == "photo"]
        videos = [row for row in rows if row.doc_type == "photo_liveness"]
        if not (PHOTO_MIN <= len(photos) <= PHOTO_MAX) or not videos:
            return
        now = datetime.now(UTC)
        video = max(videos, key=lambda row: row.updated_at or now)
        photo_bytes: list[bytes] = []
        for row in photos:
            data = await self.read_object_bytes(row.file_url)
            if not data:
                self._mark_comparison_pending(photos + [video], "照片或录像没有真正读回来，不能比对，也不能使用。")
                await db.commit()
                return
            photo_bytes.append(data)
        video_bytes = await self.read_object_bytes(video.file_url)
        if not video_bytes:
            self._mark_comparison_pending(photos + [video], "照片或录像没有真正读回来，不能比对，也不能使用。")
            await db.commit()
            return
        result = await asyncio.to_thread(compare_person, photo_bytes, video_bytes)
        if result.get("matched") is True and result.get("available") is True:
            for row in photos + [video]:
                row.status = "approved"
                row.reviewer_note = MATCHED_NOTE
                row.updated_at = now
        else:
            detail = str(result.get("detail") or "")[:500]
            self._mark_comparison_pending(photos + [video], detail)
        await db.commit()

    @staticmethod
    def _mark_comparison_pending(rows: list[UserDocument], note: str) -> None:
        now = datetime.now(UTC)
        for row in rows:
            row.status = "pending"
            row.reviewer_note = note[:500]
            row.updated_at = now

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
                doc_id=row.id,
                doc_type=row.doc_type,
                status=row.status,
                reviewer_note=row.reviewer_note,
                updated_at=row.updated_at.isoformat() if row.updated_at else None,
            )
            for row in rows
        ]
        return results

    async def get_document(
        self, db: AsyncSession, doc_id: int
    ) -> UserDocument | None:
        return cast(
            UserDocument | None,
            await db.scalar(select(UserDocument).where(UserDocument.id == doc_id)),
        )

    async def get_presigned_url(
        self,
        db: AsyncSession,
        doc_id: int,
        requester_user_id: int,
        *,
        expires_seconds: int = 3600,
        admin: bool = False,
    ) -> str:
        """Return a time-limited HTTPS URL for a verification document.

        Owners can always fetch; others need admin. Public CDN URLs are returned
        as-is when the object is not private.
        """
        doc = await self.get_document(db, doc_id)
        if doc is None:
            raise ValueError("Document not found")
        if not admin and doc.user_id != requester_user_id:
            raise PermissionError("Not allowed to access this document")

        file_url = doc.file_url or ""
        if not file_url:
            raise ValueError("Document has no file")

        # Already a public HTTPS URL and not a private material → reuse.
        if (
            file_url.startswith("http")
            and not self._is_private_ref(doc.doc_type, file_url)
            and not file_url.startswith(_COS_REF_PREFIX)
        ):
            return file_url

        backend, bucket, key = self.parse_storage_ref(file_url)
        if not key:
            raise ValueError("Cannot resolve object key from file_url")

        if backend == "cos" or (self.uses_cos and backend != "minio"):
            if not bucket:
                bucket = self._cos_bucket_for(doc.doc_type)
            return await asyncio.to_thread(
                self._presign_cos, bucket, key, expires_seconds
            )

        if not bucket:
            bucket = settings.minio_bucket
        return await asyncio.to_thread(
            self._presign_minio, bucket, key, expires_seconds
        )

    def _presign_cos(self, bucket: str, key: str, expires_seconds: int) -> str:
        client = self._get_cos()
        url = client.get_presigned_url(
            Method="GET",
            Bucket=bucket,
            Key=key,
            Expired=expires_seconds,
        )
        return str(url)

    def _presign_minio(self, bucket: str, key: str, expires_seconds: int) -> str:
        client = self._get_minio()
        url = client.presigned_get_object(
            bucket_name=bucket,
            object_name=key,
            expires=timedelta(seconds=expires_seconds),
        )
        return str(url)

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
        doc.reviewer_note = cast(Any, reviewer_note)
        doc.updated_at = datetime.now(UTC)

        user = await db.scalar(select(User).where(User.id == doc.user_id))
        if user is not None:
            approved_exists = await db.scalar(
                select(UserDocument.id)
                .where(
                    UserDocument.user_id == doc.user_id,
                    UserDocument.status == "approved",
                )
                .limit(1)
            )
            user.verification_status = "verified" if approved_exists else "unverified"
            user.updated_at = doc.updated_at

        await db.commit()
        await db.refresh(doc)
        return doc

    async def _upload_object(
        self,
        object_name: str,
        payload: bytes,
        content_type: str,
        doc_type: str | None,
        *,
        is_avatar: bool,
    ) -> str:
        if self.uses_cos:
            return await self._upload_to_cos(
                object_name=object_name,
                payload=payload,
                content_type=content_type,
                doc_type=doc_type,
                is_avatar=is_avatar,
            )
        return await self._upload_to_minio(
            object_name=object_name,
            payload=payload,
            content_type=content_type,
        )

    async def _upload_to_cos(
        self,
        object_name: str,
        payload: bytes,
        content_type: str,
        doc_type: str | None,
        *,
        is_avatar: bool,
    ) -> str:
        bucket = self._cos_bucket_for(doc_type, is_avatar=is_avatar)
        try:
            await asyncio.to_thread(
                self._sync_cos_upload, bucket, object_name, payload, content_type
            )
        except Exception as exc:
            raise ValueError(f"COS upload failed: {exc}") from exc

        # Private materials: store opaque cos:// ref so clients must use presign.
        if (
            not is_avatar
            and doc_type in _PRIVATE_DOC_TYPES
            and settings.cos_private_bucket.strip()
        ):
            return self._cos_ref(bucket, object_name)
        return self._public_cos_url(bucket, object_name)

    def _sync_cos_upload(
        self, bucket: str, object_name: str, payload: bytes, content_type: str
    ) -> None:
        self._ensure_cos_bucket(bucket)
        client = self._get_cos()
        client.put_object(
            Bucket=bucket,
            Body=payload,
            Key=object_name,
            ContentType=content_type,
            ContentLength=len(payload),
        )

    async def _upload_to_minio(
        self, object_name: str, payload: bytes, content_type: str
    ) -> str:
        try:
            await asyncio.to_thread(
                self._sync_minio_upload, object_name, payload, content_type
            )
        except S3Error as exc:
            raise ValueError(f"MinIO upload failed: {exc.code}") from exc

        scheme = "https" if settings.minio_secure else "http"
        return f"{scheme}://{settings.minio_endpoint}/{settings.minio_bucket}/{object_name}"

    def _sync_minio_upload(
        self, object_name: str, payload: bytes, content_type: str
    ) -> None:
        self._ensure_minio_bucket()
        self._get_minio().put_object(
            bucket_name=settings.minio_bucket,
            object_name=object_name,
            data=BytesIO(payload),
            length=len(payload),
            content_type=content_type,
        )


verification_service = VerificationService()
