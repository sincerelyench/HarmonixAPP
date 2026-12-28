from contextlib import asynccontextmanager
from uuid import uuid4

from fastapi import FastAPI
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from starlette.requests import Request

from app.api import (
    ai_router,
    auth_router,
    billing_router,
    bots_router,
    chat_router,
    companion_router,
    conversation_router,
    decision_router,
    device_profile_router,
    heartbeat_router,
    ideal_girlfriend_router,
    improvement_router,
    match_router,
    memory_router,
    personal_agent_router,
    profile_fields_router,
    system_router,
    trait_refresh_router,
    user_router,
    verification_router,
    voice_router,
)
from app.config import get_settings
from app.db.database import close_db, init_db
from app.db.redis import close_redis, init_redis
from app.schemas.error import ErrorResponse
from app.utils.logging import get_logger
from app.utils.request_context import clear_request_id, set_request_id


@asynccontextmanager
async def lifespan(_: FastAPI):
    await init_db()
    await init_redis()
    try:
        yield
    finally:
        await close_redis()
        await close_db()


settings = get_settings()
logger = get_logger(__name__)

app = FastAPI(title="Harmonix API", version="0.1.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth_router, prefix=settings.api_prefix)
app.include_router(system_router, prefix=settings.api_prefix)
app.include_router(trait_refresh_router, prefix=settings.api_prefix)
app.include_router(device_profile_router, prefix=settings.api_prefix)
app.include_router(user_router, prefix=settings.api_prefix)
app.include_router(match_router, prefix=settings.api_prefix)
app.include_router(billing_router, prefix=settings.api_prefix)
app.include_router(decision_router, prefix=settings.api_prefix)
app.include_router(heartbeat_router, prefix=settings.api_prefix)
app.include_router(chat_router, prefix=settings.api_prefix)
app.include_router(conversation_router, prefix=settings.api_prefix)
app.include_router(verification_router, prefix=settings.api_prefix)
app.include_router(ai_router, prefix=settings.api_prefix)
app.include_router(companion_router, prefix=settings.api_prefix)
app.include_router(bots_router, prefix=settings.api_prefix)
app.include_router(improvement_router, prefix=settings.api_prefix)
app.include_router(ideal_girlfriend_router, prefix=settings.api_prefix)
app.include_router(memory_router, prefix=settings.api_prefix)
app.include_router(personal_agent_router, prefix=settings.api_prefix)
app.include_router(profile_fields_router, prefix=settings.api_prefix)
app.include_router(voice_router, prefix=settings.api_prefix)


@app.middleware("http")
async def request_id_middleware(request: Request, call_next):
    request_id = request.headers.get("X-Request-Id") or uuid4().hex
    set_request_id(request_id)
    try:
        response = await call_next(request)
        response.headers["X-Request-Id"] = request_id
        return response
    finally:
        clear_request_id()


@app.exception_handler(RequestValidationError)
async def validation_exception_handler(
    request: Request, exc: RequestValidationError
) -> JSONResponse:
    request_id = request.headers.get("X-Request-Id") or uuid4().hex
    payload = ErrorResponse(
        code="REQUEST_VALIDATION_FAILED",
        message="Request payload validation failed",
        request_id=request_id,
        details=exc.errors(),
    )
    return JSONResponse(status_code=422, content={"detail": payload.model_dump()})


@app.exception_handler(Exception)
async def unhandled_exception_handler(request: Request, _exc: Exception) -> JSONResponse:
    request_id = request.headers.get("X-Request-Id") or uuid4().hex
    logger.exception(
        "unhandled_exception method=%s path=%s request_id=%s",
        request.method,
        request.url.path,
        request_id,
    )
    payload = ErrorResponse(
        code="INTERNAL_SERVER_ERROR",
        message="Internal server error",
        request_id=request_id,
        details=None,
    )
    return JSONResponse(status_code=500, content={"detail": payload.model_dump()})


@app.get("/healthz", tags=["system"])
async def healthz() -> dict[str, str]:
    return {"status": "ok"}
