"""
Demo seed script — inserts 15 rich personas and pre-built matches so the app
feels alive on first load without any LLM calls.

Also seeds interest / mutual / heartbeat rows so 合拍 sub-tabs are testable:
  - 合拍候选 (pending candidates)
  - 已表达 (one-sided outgoing)
  - 收到的心动 (one-sided incoming)
  - mutual (Decision banner / heartbeat eligibility)
  - heartbeat (心动 tab for selected demo users)

Login openids match frontend/iOS quick users: code "101" … "115"
(dev auth treats wx_login code as raw openid when WECHAT_APP_ID is unset).

Usage:
    # Local (docker-compose postgres on localhost:5432):
    make backend-seed
    # or:
    . .venv/bin/activate && python backend/scripts/seed_demo.py

    # Production (scoped wipe of users 101-115 only):
    ssh ubuntu@124.156.175.113
    sudo docker cp backend/scripts/seed_demo.py harmonix-backend:/tmp/seed_demo.py
    sudo docker exec -e DATABASE_URL=postgresql://harmonix:harmonix@postgres:5432/harmonix \\
      harmonix-backend python /tmp/seed_demo.py

The script is idempotent: re-running clears demo users 101-115 and re-seeds.
Non-demo users (id outside 101-115) are preserved; colliding openids are renamed.
"""

import asyncio
import hashlib
import json
import math
import random
from datetime import UTC, datetime, timedelta

import asyncpg

# ── connection ────────────────────────────────────────────────────────────────
import os

DATABASE_URL = os.getenv(
    "DATABASE_URL", "postgresql://harmonix:harmonix@localhost:5432/harmonix"
).replace("postgresql+asyncpg://", "postgresql://").replace("+asyncpg", "")
EMBEDDING_VECTOR_DIM = int(os.getenv("DOUBAO_EMBEDDING_DIM", "2048"))


async def _get_db_embedding_dim(conn: asyncpg.Connection) -> int:
    row = await conn.fetchrow(
        """
        SELECT a.atttypmod
        FROM pg_attribute a
        JOIN pg_class c ON c.oid = a.attrelid
        JOIN pg_namespace n ON n.oid = c.relnamespace
        WHERE n.nspname = 'public'
          AND c.relname = 'user_embeddings'
          AND a.attname = 'embedding'
          AND a.attnum > 0
          AND NOT a.attisdropped
        """
    )
    typmod = row["atttypmod"] if row else None
    if isinstance(typmod, int) and typmod > 0:
        return typmod
    return EMBEDDING_VECTOR_DIM

# ── demo personas ─────────────────────────────────────────────────────────────
# Each persona has a deliberately distinct trait profile so the scoring algo
# produces interesting, varied match percentages.
DEMO_USERS = [
    {
        "id": 101,
        "nickname": "苏菲亚",
        "gender": "female",
        "age": 28,
        "location": "上海",
        "name": "Sophia Chen",
        "traits": {
            "extroversion": ("value", 0.72),
            "attachment_style": ("text", "secure"),
            "communication_style": ("text", "expressive"),
            "love_language": ("text", "words"),
            "conflict_style": ("text", "collaborative"),
            "financial_attitude": ("text", "balanced"),
            "family_vision": ("text", "希望有两个孩子，重视家庭温暖和平等的伴侣关系"),
            "lifestyle": ("text", "social"),
            "marriage_priority": ("value", 0.82),
            "values": ("text", "诚实, 成长, 家庭"),
        },
        "bio": "我喜欢深度交流，重视情感表达。业余时间热爱旅行和音乐，期待找到一个能和我一起探索世界的伴侣。",
    },
    {
        "id": 102,
        "nickname": "詹姆斯",
        "gender": "male",
        "age": 30,
        "location": "北京",
        "name": "James Liu",
        "traits": {
            "extroversion": ("value", 0.68),
            "attachment_style": ("text", "secure"),
            "communication_style": ("text", "direct"),
            "love_language": ("text", "acts"),
            "conflict_style": ("text", "collaborative"),
            "financial_attitude": ("text", "balanced"),
            "family_vision": ("text", "希望建立稳定温馨的家庭，支持伴侣的个人发展"),
            "lifestyle": ("text", "balanced"),
            "marriage_priority": ("value", 0.78),
            "values": ("text", "责任, 诚信, 陪伴"),
        },
        "bio": "理性且有责任心，喜欢通过行动表达爱意。擅长倾听，追求稳定、有深度的长期关系。",
    },
    {
        "id": 103,
        "nickname": "艾米丽",
        "gender": "female",
        "age": 26,
        "location": "广州",
        "name": "Emily Zhang",
        "traits": {
            "extroversion": ("value", 0.45),
            "attachment_style": ("text", "anxious"),
            "communication_style": ("text", "expressive"),
            "love_language": ("text", "time"),
            "conflict_style": ("text", "accommodating"),
            "financial_attitude": ("text", "saver"),
            "family_vision": ("text", "珍视亲密关系，希望伴侣能感受到我的付出"),
            "lifestyle": ("text", "homebody"),
            "marriage_priority": ("value", 0.88),
            "values": ("text", "安全感, 忠诚, 温暖"),
        },
        "bio": "我是一个内心细腻的人，喜欢安静的生活。对感情认真且投入，希望找到一个给我安全感的人。",
    },
    {
        "id": 104,
        "nickname": "凯文",
        "gender": "male",
        "age": 32,
        "location": "深圳",
        "name": "Kevin Wang",
        "traits": {
            "extroversion": ("value", 0.85),
            "attachment_style": ("text", "secure"),
            "communication_style": ("text", "direct"),
            "love_language": ("text", "touch"),
            "conflict_style": ("text", "collaborative"),
            "financial_attitude": ("text", "risk_taker"),
            "family_vision": ("text", "享受生活的同时建立家庭，不急于形式但重视情感连接"),
            "lifestyle": ("text", "adventurous"),
            "marriage_priority": ("value", 0.6),
            "values": ("text", "自由, 激情, 冒险"),
        },
        "bio": "创业者，热爱生活，充满活力。喜欢运动和挑战，寻找能和我一起创造精彩人生的伴侣。",
    },
    {
        "id": 105,
        "nickname": "莉莉",
        "gender": "female",
        "age": 29,
        "location": "成都",
        "name": "Lily Zhao",
        "traits": {
            "extroversion": ("value", 0.55),
            "attachment_style": ("text", "secure"),
            "communication_style": ("text", "indirect"),
            "love_language": ("text", "acts"),
            "conflict_style": ("text", "collaborative"),
            "financial_attitude": ("text", "saver"),
            "family_vision": ("text", "希望两人共同成长，建立平等互尊的家庭"),
            "lifestyle": ("text", "balanced"),
            "marriage_priority": ("value", 0.75),
            "values": ("text", "独立, 理解, 共同成长"),
        },
        "bio": "设计师，用细节表达爱意。享受平静的生活，也喜欢有深度的对话。寻找志同道合、相互成就的伴侣。",
    },
    {
        "id": 106,
        "nickname": "艾瑞克",
        "gender": "male",
        "age": 27,
        "location": "杭州",
        "name": "Eric Sun",
        "traits": {
            "extroversion": ("value", 0.62),
            "attachment_style": ("text", "avoidant"),
            "communication_style": ("text", "reserved"),
            "love_language": ("text", "time"),
            "conflict_style": ("text", "avoidant"),
            "financial_attitude": ("text", "balanced"),
            "family_vision": ("text", "希望找到能给彼此空间同时又深度连接的关系"),
            "lifestyle": ("text", "balanced"),
            "marriage_priority": ("value", 0.55),
            "values": ("text", "个人空间, 信任, 慢慢了解"),
        },
        "bio": "程序员，内敛但真诚。喜欢给彼此足够的空间，但也渴望建立深度信任的关系。",
    },
    {
        "id": 107,
        "nickname": "大卫",
        "gender": "male",
        "age": 34,
        "location": "南京",
        "name": "David Wu",
        "traits": {
            "extroversion": ("value", 0.35),
            "attachment_style": ("text", "avoidant"),
            "communication_style": ("text", "indirect"),
            "love_language": ("text", "time"),
            "conflict_style": ("text", "avoidant"),
            "financial_attitude": ("text", "saver"),
            "family_vision": ("text", "倾向于丁克，或者顺其自然，更看重两个人的相处质量"),
            "lifestyle": ("text", "homebody"),
            "marriage_priority": ("value", 0.40),
            "values": ("text", "自由, 平静, 思考"),
        },
        "bio": "独立研究员，喜欢阅读和独处。不擅长热闹的场合，希望能遇到一个能够共享安静时光的人。",
    },
    {
        "id": 108,
        "nickname": "艾莉丝",
        "gender": "female",
        "age": 25,
        "location": "武汉",
        "name": "Alice Lin",
        "traits": {
            "extroversion": ("value", 0.90),
            "attachment_style": ("text", "anxious"),
            "communication_style": ("text", "expressive"),
            "love_language": ("text", "words"),
            "conflict_style": ("text", "competitive"),
            "financial_attitude": ("text", "spender"),
            "family_vision": ("text", "期待充满欢声笑语的大家庭，喜欢热闹"),
            "lifestyle": ("text", "social"),
            "marriage_priority": ("value", 0.85),
            "values": ("text", "热情, 浪漫, 分享"),
        },
        "bio": "充满活力的市场策划，总是停不下来。喜欢探索新餐厅和社交活动。渴望被肯定和持续的关爱。",
    },
    {
        "id": 109,
        "nickname": "汤姆",
        "gender": "male",
        "age": 29,
        "location": "西安",
        "name": "Tom Zhou",
        "traits": {
            "extroversion": ("value", 0.50),
            "attachment_style": ("text", "secure"),
            "communication_style": ("text", "direct"),
            "love_language": ("text", "acts"),
            "conflict_style": ("text", "collaborative"),
            "financial_attitude": ("text", "risk_taker"),
            "family_vision": ("text", "希望能在奋斗的同时兼顾家庭，愿意共同承担责任"),
            "lifestyle": ("text", "balanced"),
            "marriage_priority": ("value", 0.70),
            "values": ("text", "进取, 责任, 真诚"),
        },
        "bio": "科技行业的连续创业者，工作较忙但重视质量时间。认为行动比语言更重要，期待能互相扶持的伴侣。",
    },
    {
        "id": 110,
        "nickname": "柔伊",
        "gender": "female",
        "age": 31,
        "location": "重庆",
        "name": "Zoe Chen",
        "traits": {
            "extroversion": ("value", 0.75),
            "attachment_style": ("text", "disorganized"),
            "communication_style": ("text", "expressive"),
            "love_language": ("text", "touch"),
            "conflict_style": ("text", "accommodating"),
            "financial_attitude": ("text", "balanced"),
            "family_vision": ("text", "对婚姻既向往又有点害怕，希望顺其自然"),
            "lifestyle": ("text", "adventurous"),
            "marriage_priority": ("value", 0.60),
            "values": ("text", "真实, 刺激, 包容"),
        },
        "bio": "独立摄影师，常年在外奔波。性格火辣直率，但也容易缺乏安全感。希望能找到一个能接纳我所有样子的人。",
    },
    {
        "id": 111,
        "nickname": "迈克尔",
        "gender": "male",
        "age": 28,
        "location": "苏州",
        "name": "Michael Yang",
        "traits": {
            "extroversion": ("value", 0.60),
            "attachment_style": ("text", "secure"),
            "communication_style": ("text", "reserved"),
            "love_language": ("text", "gifts"),
            "conflict_style": ("text", "collaborative"),
            "financial_attitude": ("text", "saver"),
            "family_vision": ("text", "传统的家庭观念，希望能有稳定的生活环境"),
            "lifestyle": ("text", "homebody"),
            "marriage_priority": ("value", 0.90),
            "values": ("text", "传统, 稳定, 顾家"),
        },
        "bio": "医生，生活规律且严谨。虽然不善言辞，但会用心记住对方的喜好并准备惊喜。以结婚为目的寻找长期关系。",
    },
    {
        "id": 112,
        "nickname": "菲奥娜",
        "gender": "female",
        "age": 27,
        "location": "厦门",
        "name": "Fiona Huang",
        "traits": {
            "extroversion": ("value", 0.82),
            "attachment_style": ("text", "secure"),
            "communication_style": ("text", "indirect"),
            "love_language": ("text", "time"),
            "conflict_style": ("text", "collaborative"),
            "financial_attitude": ("text", "balanced"),
            "family_vision": ("text", "理想的家庭是两个人像朋友一样无话不谈"),
            "lifestyle": ("text", "balanced"),
            "marriage_priority": ("value", 0.75),
            "values": ("text", "沟通, 平等, 乐趣"),
        },
        "bio": "咖啡店主，喜欢慢节奏的生活。享受和喜欢的人一起虚度光阴。性格温和但有自己的坚持。",
    },
    {
        "id": 113,
        "nickname": "理查德",
        "gender": "male",
        "age": 33,
        "location": "长沙",
        "name": "Richard Xu",
        "traits": {
            "extroversion": ("value", 0.70),
            "attachment_style": ("text", "anxious"),
            "communication_style": ("text", "direct"),
            "love_language": ("text", "touch"),
            "conflict_style": ("text", "competitive"),
            "financial_attitude": ("text", "spender"),
            "family_vision": ("text", "希望家庭充满活力，喜欢带家人四处旅行"),
            "lifestyle": ("text", "social"),
            "marriage_priority": ("value", 0.65),
            "values": ("text", "享乐, 冲动, 活力"),
        },
        "bio": "娱乐行业从业者，生活节奏快。喜欢热烈的感情表达，渴望时刻感受到对方的爱意。",
    },
    {
        "id": 114,
        "nickname": "格蕾丝",
        "gender": "female",
        "age": 30,
        "location": "青岛",
        "name": "Grace Li",
        "traits": {
            "extroversion": ("value", 0.40),
            "attachment_style": ("text", "avoidant"),
            "communication_style": ("text", "reserved"),
            "love_language": ("text", "acts"),
            "conflict_style": ("text", "avoidant"),
            "financial_attitude": ("text", "saver"),
            "family_vision": ("text", "个人空间很重要，即使结婚也需要各自独立的生活圈"),
            "lifestyle": ("text", "homebody"),
            "marriage_priority": ("value", 0.45),
            "values": ("text", "独立, 边界, 质朴"),
        },
        "bio": "会计师，注重细节和规划。性格慢热，需要很长时间才能建立信任。比起甜言蜜语，更看重实际的行动。",
    },
    {
        "id": 115,
        "nickname": "卢卡斯",
        "gender": "male",
        "age": 26,
        "location": "大连",
        "name": "Lucas Guo",
        "traits": {
            "extroversion": ("value", 0.65),
            "attachment_style": ("text", "secure"),
            "communication_style": ("text", "expressive"),
            "love_language": ("text", "words"),
            "conflict_style": ("text", "collaborative"),
            "financial_attitude": ("text", "risk_taker"),
            "family_vision": ("text", "开放的家庭观念，欢迎任何可能的形式"),
            "lifestyle": ("text", "adventurous"),
            "marriage_priority": ("value", 0.50),
            "values": ("text", "探索, 乐观, 共鸣"),
        },
        "bio": "游戏设计师，脑子里充满奇思妙想。希望寻找一个能和我一起打游戏、聊宇宙和探索未知的好奇宝宝。",
    },
]

# Pre-seed some chat conversations for user 101 ↔ 102 match
DEMO_CONVERSATIONS = [
    {"role": "user", "content": "你好，看到你的档案感觉很有共鸣 😊"},
    {"role": "assistant", "content": "你好！谢谢你的主动，我也觉得我们有很多共同点。你平时喜欢怎么度过周末？"},
    {"role": "user", "content": "我喜欢去图书馆或者爬山，偶尔和朋友聚会。你呢？"},
    {"role": "assistant", "content": "我也喜欢户外活动！你说的爬山让我想到最近刚去了黄山，风景真的很美。你有没有去过想去的地方？"},
    {"role": "user", "content": "一直想去西藏，感觉那里的山和天空会很震撼"},
]

# Interest / crush scenarios applied AFTER all pairs are inserted as pending.
# Scores stay deterministic from traits; we only set confirmation flags + status.
#
# Viewer 101 (苏菲亚) after seed:
#   合拍候选  — remaining opposite-gender pending (e.g. 106/107/115…)
#   已表达    — 101→109 waiting
#   收到的心动 — 102 / 104 / 113 liked 101
#   Decision  — 101↔111 is mutual (green banner; can complete heartbeat manually)
# Viewer 103 or 104:
#   心动 tab  — 103↔104 already in heartbeat with sample messages
DEMO_INTEREST_SCENARIOS: list[dict] = [
    # Incoming crushes for 101
    {"a": 101, "b": 102, "confirmed": [102], "status": "pending", "label": "102→101 单边心动"},
    {"a": 101, "b": 104, "confirmed": [104], "status": "pending", "label": "104→101 单边心动"},
    {"a": 101, "b": 113, "confirmed": [113], "status": "pending", "label": "113→101 单边心动"},
    # Outgoing from 101 (已表达 / waiting)
    {"a": 101, "b": 109, "confirmed": [101], "status": "pending", "label": "101→109 已表达等待"},
    # Mutual (not yet heartbeat) — Decision banner path
    {
        "a": 101,
        "b": 111,
        "confirmed": [101, 111],
        "status": "mutual",
        "wait_days": 7,
        "label": "101↔111 mutual",
    },
    # Heartbeat pair for 心动 tab testing (avoid putting this on 101 so her 合拍 tab stays)
    {
        "a": 103,
        "b": 104,
        "confirmed": [103, 104],
        "status": "heartbeat",
        "label": "103↔104 heartbeat",
    },
]

DEMO_HEARTBEAT_MESSAGES = [
    {"sender": 103, "content": "嗨凯文，很高兴我们进入了专属阶段 😊"},
    {"sender": 104, "content": "我也是！周末有空一起去骑行吗？"},
    {"sender": 103, "content": "好呀，我周六下午有空，你定个路线吧。"},
]

# Optional occupation shown on match cards (B1 profile fields).
DEMO_OCCUPATIONS = {
    101: "品牌策略",
    102: "产品经理",
    103: "插画师",
    104: "创业者",
    105: "视觉设计师",
    106: "程序员",
    107: "研究员",
    108: "市场策划",
    109: "创业者",
    110: "摄影师",
    111: "医生",
    112: "咖啡店主",
    113: "娱乐从业者",
    114: "会计师",
    115: "游戏设计师",
}


# ── embedding helper ──────────────────────────────────────────────────────────

def _pseudo_embedding(text: str, dimensions: int = EMBEDDING_VECTOR_DIM) -> list[float]:
    """Deterministic L2-normalized pseudo embedding — same logic as utils/embedding.py."""
    digest = hashlib.sha256(text.encode("utf-8")).hexdigest()
    seed = int(digest[:16], 16)
    rng = random.Random(seed)
    raw = [rng.uniform(-1.0, 1.0) for _ in range(dimensions)]
    norm = math.sqrt(sum(v * v for v in raw)) or 1.0
    return [round(v / norm, 6) for v in raw]


# ── scoring (mirrors scoring.py) ──────────────────────────────────────────────

ATTACHMENT_MATRIX = {
    "secure":       {"secure": 1.0,  "anxious": 0.82, "avoidant": 0.78, "disorganized": 0.6},
    "anxious":      {"secure": 0.82, "anxious": 0.64, "avoidant": 0.38, "disorganized": 0.45},
    "avoidant":     {"secure": 0.78, "anxious": 0.38, "avoidant": 0.58, "disorganized": 0.4},
    "disorganized": {"secure": 0.6,  "anxious": 0.45, "avoidant": 0.4,  "disorganized": 0.3},
}

STYLE_COMPAT = {
    "communication_style": {
        "direct:direct": 1.0, "expressive:expressive": 0.92,
        "indirect:indirect": 0.88, "reserved:reserved": 0.85,
        "direct:expressive": 0.85, "indirect:reserved": 0.85,
        "direct:indirect": 0.72, "direct:reserved": 0.68,
        "expressive:indirect": 0.70, "expressive:reserved": 0.65,
    },
    "love_language": {
        "words:words": 1.0, "acts:acts": 1.0, "gifts:gifts": 1.0,
        "time:time": 1.0, "touch:touch": 1.0,
        "acts:words": 0.78, "acts:time": 0.80, "gifts:words": 0.72,
        "time:words": 0.75, "acts:touch": 0.74, "time:touch": 0.73,
        "gifts:time": 0.68, "acts:gifts": 0.65, "gifts:touch": 0.62,
        "touch:words": 0.70,
    },
    "conflict_style": {
        "collaborative:collaborative": 1.0, "accommodating:accommodating": 0.78,
        "avoidant:avoidant": 0.60, "competitive:competitive": 0.42,
        "accommodating:collaborative": 0.84, "avoidant:collaborative": 0.65,
        "collaborative:competitive": 0.55, "accommodating:avoidant": 0.62,
        "accommodating:competitive": 0.48, "avoidant:competitive": 0.35,
    },
    "financial_attitude": {
        "saver:saver": 1.0, "balanced:balanced": 1.0,
        "spender:spender": 0.72, "risk_taker:risk_taker": 0.70,
        "balanced:saver": 0.82, "balanced:spender": 0.75,
        "balanced:risk_taker": 0.72, "risk_taker:saver": 0.52,
        "saver:spender": 0.45, "risk_taker:spender": 0.60,
    },
}

WEIGHTS = {
    "location": 0.40,
    "attachment": 0.15, "extroversion": 0.09, "communication": 0.09,
    "love_language": 0.06, "conflict": 0.09, "financial": 0.06,
    "marriage_priority": 0.06,
}


def _norm_pair(a: str, b: str) -> str:
    return f"{a}:{b}" if a <= b else f"{b}:{a}"


def _style(kind: str, a: str, b: str) -> float:
    matrix = STYLE_COMPAT.get(kind, {})
    key = _norm_pair(a, b)
    return matrix.get(key, 1.0 if a == b else 0.7)


def _num(a: float, b: float) -> float:
    return max(0.0, 1.0 - abs(a - b))


def _city_key(value: str | None) -> str:
    if not value:
        return ""
    city = value.strip().split(",")[0].split("，")[0].strip().replace(" ", "")
    if city.endswith("市") and len(city) > 1:
        city = city[:-1]
    return city


def compute_score(a: dict, b: dict, a_location: str | None = None, b_location: str | None = None) -> tuple[float, dict[str, float]]:
    att = ATTACHMENT_MATRIX.get(a["attachment_style"], ATTACHMENT_MATRIX["secure"]).get(
        b["attachment_style"], 0.6
    )
    ext = _num(a["extroversion"], b["extroversion"])
    com = _style("communication_style", a["communication_style"], b["communication_style"])
    ll  = _style("love_language", a["love_language"], b["love_language"])
    con = _style("conflict_style", a["conflict_style"], b["conflict_style"])
    fin = _style("financial_attitude", a["financial_attitude"], b["financial_attitude"])
    mp  = _num(a["marriage_priority"], b["marriage_priority"])

    left, right = _city_key(a_location), _city_key(b_location)
    if not left or not right:
        location = 0.5
    else:
        location = 1.0 if left == right else 0.0
    breakdown = {
        "location": round(location, 4),
        "attachment": round(att, 4), "extroversion": round(ext, 4),
        "communication": round(com, 4), "love_language": round(ll, 4),
        "conflict": round(con, 4), "financial": round(fin, 4),
        "marriage_priority": round(mp, 4),
    }
    total = round(sum(breakdown[k] * WEIGHTS[k] for k in WEIGHTS), 4)
    return total, breakdown


def build_reason(score: float, breakdown: dict[str, float]) -> str:
    """Chinese explanation that is NOT the match_engine deterministic prefix.

    match_engine treats reasons starting with \"规则估算：\" (or legacy
    \"Overall compatibility\") as stubs and may regenerate them via LLM.
    Seeding a different Chinese sentence keeps the list fast and offline-friendly.
    """
    top = sorted(breakdown.items(), key=lambda kv: kv[1], reverse=True)[:3]
    label = {
        "attachment": "依恋风格",
        "extroversion": "外向度",
        "communication": "沟通方式",
        "love_language": "爱的语言",
        "conflict": "冲突处理",
        "financial": "金钱观",
        "marriage_priority": "婚姻优先级",
        "location": "常住城市",
    }
    factors = "、".join(f"{label.get(k, k)} {v:.0%}" for k, v in top)
    pct = int(round(score * 100))
    return f"你们的契合度约 {pct}%，在{factors}上尤为接近。"


# ── main ──────────────────────────────────────────────────────────────────────

async def main() -> None:
    print(f"Connecting to: {DATABASE_URL}")
    conn = await asyncpg.connect(DATABASE_URL)
    try:
        embedding_dim = await _get_db_embedding_dim(conn)
        print(f"Using embedding dimension: {embedding_dim}")
        now = datetime.now(UTC)
        demo_ids = [u["id"] for u in DEMO_USERS]

        # ── 1. Wipe existing demo data (idempotent, scoped to 101-115) ─────
        print("Clearing existing demo data (users 101-115 only)...")
        # Free openids that collide with quick-login codes ("101"…"115") on
        # non-demo rows so INSERT can reclaim them for the seeded personas.
        demo_openids = [str(i) for i in demo_ids] + [f"demo_{i}" for i in demo_ids]
        freed = await conn.execute(
            """
            UPDATE users
               SET openid = 'legacy_' || id::text || '_' || COALESCE(openid, 'none')
             WHERE openid = ANY($1::text[])
               AND NOT (id = ANY($2::bigint[]))
            """,
            demo_openids,
            demo_ids,
        )
        print(f"  freed colliding openids on non-demo users: {freed}")

        # Clear heartbeat pointers before deleting matches (FK SET NULL also works,
        # but be explicit for readability).
        await conn.execute(
            "UPDATE users SET heartbeat_match_id = NULL WHERE id = ANY($1::bigint[])",
            demo_ids,
        )
        # Delete matches that involve demo users (cascades to conversations /
        # heartbeat_messages / memories scoped to those matches).
        await conn.execute(
            "DELETE FROM matches WHERE user_low = ANY($1::bigint[]) OR user_high = ANY($1::bigint[])",
            demo_ids,
        )
        # Delete events referencing demo users to satisfy FK constraints (no CASCADE).
        await conn.execute(
            "DELETE FROM events WHERE user_id = ANY($1::bigint[]) OR target_user_id = ANY($1::bigint[])",
            demo_ids,
        )
        # Delete users (cascades to traits, embeddings, documents, preferences, …)
        await conn.execute(
            "DELETE FROM users WHERE id = ANY($1::bigint[])", demo_ids
        )

        # ── 2. Insert users ────────────────────────────────────────────────
        # openid == str(id) so frontend wxLogin("101") / iOS demo switcher hit
        # the seeded persona instead of creating a fresh empty user.
        print("Inserting demo users...")
        for u in DEMO_USERS:
            await conn.execute(
                """
                INSERT INTO users (
                    id, nickname, gender, age, location, occupation,
                    onboarding_stage, openid, verification_status,
                    created_at, updated_at
                )
                VALUES ($1, $2, $3, $4, $5, $6, 'active', $7, 'verified', $8, $8)
                """,
                u["id"],
                u.get("nickname"),
                u["gender"],
                u["age"],
                u["location"],
                DEMO_OCCUPATIONS.get(u["id"]),
                str(u["id"]),
                now,
            )

        # ── 3. Insert traits ───────────────────────────────────────────────
        print("Inserting traits...")
        CONFIDENCE = {
            "extroversion": 0.88, "attachment_style": 0.85,
            "communication_style": 0.84, "love_language": 0.82,
            "conflict_style": 0.83, "financial_attitude": 0.80,
            "family_vision": 0.77, "lifestyle": 0.81,
            "marriage_priority": 0.87, "values": 0.79,
        }
        for u in DEMO_USERS:
            for key, (kind, val) in u["traits"].items():
                tv = val if kind == "value" else None
                tt = val if kind == "text" else None
                await conn.execute(
                    """
                    INSERT INTO user_traits (user_id, trait_key, trait_value, trait_text, confidence, updated_at)
                    VALUES ($1, $2, $3, $4, $5, $6)
                    """,
                    u["id"], key, tv, tt, CONFIDENCE.get(key, 0.8), now,
                )

        # ── 4. Insert embeddings ───────────────────────────────────────────
        print("Inserting pseudo-embeddings...")
        for u in DEMO_USERS:
            # Build a deterministic trait summary string — same format as user_modeling.py
            trait_summary = {
                k: (v if kind == "value" else v)
                for k, (kind, v) in u["traits"].items()
            }
            text = str(sorted(trait_summary.items()))
            vec = _pseudo_embedding(text, dimensions=embedding_dim)
            vec_str = "[" + ",".join(str(v) for v in vec) + "]"
            await conn.execute(
                """
                INSERT INTO user_embeddings (user_id, embedding, updated_at)
                VALUES ($1, $2::vector, $3)
                """,
                u["id"], vec_str, now,
            )

        # ── 5. Build trait lookup for scoring ─────────────────────────────
        trait_by_user: dict[int, dict] = {}
        for u in DEMO_USERS:
            flat: dict = {}
            for key, (kind, val) in u["traits"].items():
                flat[key] = val
            trait_by_user[u["id"]] = flat

        # ── 6. Pre-compute and insert matches (all unique pairs) ───────────
        print("Computing match scores and inserting matches...")
        ids = demo_ids
        location_by_user = {u["id"]: u.get("location") for u in DEMO_USERS}
        inserted_matches: dict[tuple[int, int], int] = {}  # (low, high) → match_id
        for i, uid_a in enumerate(ids):
            for uid_b in ids[i + 1:]:
                user_low = min(uid_a, uid_b)
                user_high = max(uid_a, uid_b)
                score, breakdown = compute_score(
                    trait_by_user[uid_a],
                    trait_by_user[uid_b],
                    location_by_user.get(uid_a),
                    location_by_user.get(uid_b),
                )
                reason = build_reason(score, breakdown)
                row = await conn.fetchrow(
                    """
                    INSERT INTO matches
                        (user_low, user_high, score, status, score_breakdown,
                         ai_reason_text, confirmed_by_low, confirmed_by_high,
                         declined_by_low, declined_by_high,
                         created_at, updated_at)
                    VALUES ($1,$2,$3,'pending',$4,$5,false,false,false,false,$6,$6)
                    RETURNING id
                    """,
                    user_low, user_high, score, json.dumps(breakdown), reason, now,
                )
                match_id = row["id"]
                inserted_matches[(user_low, user_high)] = match_id
                print(f"  match {user_low}↔{user_high}  score={score:.3f}  id={match_id}")

        # ── 7. Apply interest / mutual / heartbeat scenarios ───────────────
        print("Applying demo interest scenarios...")
        for scenario in DEMO_INTEREST_SCENARIOS:
            uid_a = scenario["a"]
            uid_b = scenario["b"]
            user_low = min(uid_a, uid_b)
            user_high = max(uid_a, uid_b)
            match_id = inserted_matches.get((user_low, user_high))
            if match_id is None:
                print(f"  SKIP {scenario['label']}: match missing")
                continue

            confirmed = set(scenario["confirmed"])
            confirmed_by_low = user_low in confirmed
            confirmed_by_high = user_high in confirmed
            status = scenario["status"]
            wait_deadline = None
            if status == "mutual" or scenario.get("wait_days"):
                days = int(scenario.get("wait_days") or 7)
                wait_deadline = now + timedelta(days=days)

            await conn.execute(
                """
                UPDATE matches
                   SET confirmed_by_low = $2,
                       confirmed_by_high = $3,
                       status = $4,
                       wait_deadline = $5,
                       updated_at = $6
                 WHERE id = $1
                """,
                match_id,
                confirmed_by_low,
                confirmed_by_high,
                status,
                wait_deadline,
                now,
            )
            print(
                f"  {scenario['label']}: match_id={match_id} "
                f"status={status} confirmed=low:{confirmed_by_low}/high:{confirmed_by_high}"
            )

            if status == "heartbeat":
                await conn.execute(
                    "UPDATE users SET heartbeat_match_id = $1, updated_at = $2 WHERE id = ANY($3::bigint[])",
                    match_id,
                    now,
                    [uid_a, uid_b],
                )
                print(f"Seeding heartbeat messages for match {match_id}...")
                for idx, msg in enumerate(DEMO_HEARTBEAT_MESSAGES):
                    await conn.execute(
                        """
                        INSERT INTO heartbeat_messages
                            (match_id, sender_user_id, content, created_at)
                        VALUES ($1, $2, $3, $4)
                        """,
                        match_id,
                        msg["sender"],
                        msg["content"],
                        datetime(2026, 3, 28, 14 + idx, 0, 0, tzinfo=UTC),
                    )

        # ── 8. Seed demo conversation for 101 ↔ 102 ───────────────────────
        key = (min(101, 102), max(101, 102))
        match_id_101_102 = inserted_matches.get(key)
        if match_id_101_102:
            print(f"Seeding demo conversation for match {match_id_101_102}...")
            user_cycle = [101, 102, 101, 102, 101]
            for idx, msg in enumerate(DEMO_CONVERSATIONS):
                speaker = user_cycle[idx]
                await conn.execute(
                    """
                    INSERT INTO conversations (match_id, user_id, role, content, created_at)
                    VALUES ($1, $2, $3, $4, $5)
                    """,
                    match_id_101_102, speaker, msg["role"], msg["content"],
                    datetime(2026, 3, 27, 10 + idx, 0, 0, tzinfo=UTC),
                )

        # ── 9. Reset postgres sequences so new rows don't conflict ─────────
        print("Resetting sequences...")
        await conn.execute(
            "SELECT setval('users_id_seq', GREATEST((SELECT MAX(id) FROM users), 200))"
        )
        await conn.execute(
            "SELECT setval('matches_id_seq', GREATEST((SELECT MAX(id) FROM matches), 1))"
        )

        print("\nDemo seed complete!")
        print("Demo user IDs:", demo_ids)
        print("Login: wx_login code = user id string (e.g. \"101\" for 苏菲亚).")
        for u in DEMO_USERS:
            print(f"  User {u['id']}: {u.get('nickname') or u['name']} — {u['location']}")
        print("\nHow to test 合拍:")
        print("  Login as 101 → 合拍候选有男性候选人；「收到的心动」有 102/104/113；")
        print("               「已表达」有 109；打开与 111 的 Decision 可见 mutual 横幅。")
        print("  Login as 103 or 104 → 导航切到「心动」tab，可看 heartbeat 聊天。")
        print("User 101 (苏菲亚) should also see strong pending candidates among remaining males.")

    finally:
        await conn.close()


if __name__ == "__main__":
    asyncio.run(main())
