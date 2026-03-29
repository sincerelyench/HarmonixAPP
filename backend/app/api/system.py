from fastapi import APIRouter

from app.services.llm_service import llm_service

router = APIRouter(prefix="/system", tags=["system"])


@router.get("/health/llm")
async def llm_health() -> dict:
    return await llm_service.health_probe()
