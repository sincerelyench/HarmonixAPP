from typing import Annotated

from fastapi import APIRouter, Depends, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user
from app.db.database import get_db_session
from app.schemas.device_profile import (
    DeviceProfileGetResponse,
    DeviceProfilePutRequest,
    DeviceProfileResponse,
)
from app.services.device_profile_service import device_profile_service
from app.utils.errors import raise_http_error

router = APIRouter(prefix="/user/device-profile", tags=["device-profile"])


@router.get("", response_model=DeviceProfileGetResponse)
async def get_device_profile(
    current_user_id: Annotated[int, Depends(get_current_user)],
    db: AsyncSession = Depends(get_db_session),
) -> DeviceProfileGetResponse:
    return await device_profile_service.get_profile(db=db, user_id=current_user_id)


@router.put("", response_model=DeviceProfileResponse)
async def put_device_profile(
    payload: DeviceProfilePutRequest,
    current_user_id: Annotated[int, Depends(get_current_user)],
    db: AsyncSession = Depends(get_db_session),
) -> DeviceProfileResponse:
    try:
        return await device_profile_service.put_profile(
            db=db, user_id=current_user_id, payload=payload
        )
    except ValueError as exc:
        raise_http_error(
            status_code=404,
            code="USER_NOT_FOUND",
            message=str(exc),
        )


@router.delete("", status_code=status.HTTP_204_NO_CONTENT)
async def delete_device_profile(
    current_user_id: Annotated[int, Depends(get_current_user)],
    db: AsyncSession = Depends(get_db_session),
) -> None:
    await device_profile_service.delete_profile(db=db, user_id=current_user_id)
