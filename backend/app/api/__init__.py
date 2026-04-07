from app.api.ai import router as ai_router
from app.api.auth import router as auth_router
from app.api.chat import router as chat_router
from app.api.companion import router as companion_router
from app.api.decision import router as decision_router
from app.api.match import router as match_router
from app.api.memory import router as memory_router
from app.api.system import router as system_router
from app.api.user import router as user_router
from app.api.verification import router as verification_router

__all__ = [
    "ai_router",
    "auth_router",
    "system_router",
    "user_router",
    "match_router",
    "decision_router",
    "chat_router",
    "verification_router",
    "companion_router",
    "memory_router",
]
