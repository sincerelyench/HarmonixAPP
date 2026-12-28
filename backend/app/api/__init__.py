from app.api.ai import router as ai_router
from app.api.auth import router as auth_router
from app.api.billing import router as billing_router
from app.api.bots import router as bots_router
from app.api.chat import router as chat_router
from app.api.companion import router as companion_router
from app.api.conversation import router as conversation_router
from app.api.decision import router as decision_router
from app.api.device_profile import router as device_profile_router
from app.api.heartbeat import router as heartbeat_router
from app.api.ideal_girlfriend import router as ideal_girlfriend_router
from app.api.improvement import router as improvement_router
from app.api.match import router as match_router
from app.api.memory import router as memory_router
from app.api.personal_agent import router as personal_agent_router
from app.api.profile_fields import router as profile_fields_router
from app.api.system import router as system_router
from app.api.trait_refresh import router as trait_refresh_router
from app.api.user import router as user_router
from app.api.verification import router as verification_router
from app.api.voice import router as voice_router

__all__ = [
    "ai_router",
    "auth_router",
    "billing_router",
    "bots_router",
    "system_router",
    "trait_refresh_router",
    "user_router",
    "match_router",
    "decision_router",
    "device_profile_router",
    "heartbeat_router",
    "chat_router",
    "conversation_router",
    "verification_router",
    "companion_router",
    "improvement_router",
    "ideal_girlfriend_router",
    "memory_router",
    "personal_agent_router",
    "profile_fields_router",
    "voice_router",
]
