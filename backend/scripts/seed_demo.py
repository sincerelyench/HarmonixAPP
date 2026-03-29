"""
Demo seed script — inserts 6 rich personas and pre-built matches so the app
feels alive on first load without any LLM calls.

Usage:
    # With docker-compose running:
    make backend-seed
    # or directly:
    . .venv/bin/activate && python backend/scripts/seed_demo.py

The script is idempotent: re-running it clears existing demo data and re-seeds.
"""

import asyncio
import hashlib
import math
import random
import sys
from datetime import UTC, datetime

import asyncpg

# ── connection ────────────────────────────────────────────────────────────────
import os

DATABASE_URL = os.getenv(
    "DATABASE_URL", "postgresql://harmonix:harmonix@localhost:5432/harmonix"
).replace("postgresql+asyncpg://", "postgresql://").replace("+asyncpg", "")
EMBEDDING_VECTOR_DIM = int(os.getenv("EMBEDDING_VECTOR_DIM", "1024"))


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
        "location": "Shanghai, CN",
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
        "location": "Beijing, CN",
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
        "location": "Guangzhou, CN",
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
        "location": "Shenzhen, CN",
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
        "location": "Chengdu, CN",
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
        "nickname": "Eric",
        "gender": "male",
        "age": 27,
        "location": "Hangzhou, CN",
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
]

# Pre-seed some chat conversations for user 101 ↔ 102 match
DEMO_CONVERSATIONS = [
    {"role": "user", "content": "你好，看到你的档案感觉很有共鸣 😊"},
    {"role": "assistant", "content": "你好！谢谢你的主动，我也觉得我们有很多共同点。你平时喜欢怎么度过周末？"},
    {"role": "user", "content": "我喜欢去图书馆或者爬山，偶尔和朋友聚会。你呢？"},
    {"role": "assistant", "content": "我也喜欢户外活动！你说的爬山让我想到最近刚去了黄山，风景真的很美。你有没有去过想去的地方？"},
    {"role": "user", "content": "一直想去西藏，感觉那里的山和天空会很震撼"},
]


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
    "attachment": 0.25, "extroversion": 0.15, "communication": 0.15,
    "love_language": 0.1, "conflict": 0.15, "financial": 0.1,
    "marriage_priority": 0.1,
}


def _norm_pair(a: str, b: str) -> str:
    return f"{a}:{b}" if a <= b else f"{b}:{a}"


def _style(kind: str, a: str, b: str) -> float:
    matrix = STYLE_COMPAT.get(kind, {})
    key = _norm_pair(a, b)
    return matrix.get(key, 1.0 if a == b else 0.7)


def _num(a: float, b: float) -> float:
    return max(0.0, 1.0 - abs(a - b))


def compute_score(a: dict, b: dict) -> tuple[float, dict[str, float]]:
    att = ATTACHMENT_MATRIX.get(a["attachment_style"], ATTACHMENT_MATRIX["secure"]).get(
        b["attachment_style"], 0.6
    )
    ext = _num(a["extroversion"], b["extroversion"])
    com = _style("communication_style", a["communication_style"], b["communication_style"])
    ll  = _style("love_language", a["love_language"], b["love_language"])
    con = _style("conflict_style", a["conflict_style"], b["conflict_style"])
    fin = _style("financial_attitude", a["financial_attitude"], b["financial_attitude"])
    mp  = _num(a["marriage_priority"], b["marriage_priority"])

    breakdown = {
        "attachment": round(att, 4), "extroversion": round(ext, 4),
        "communication": round(com, 4), "love_language": round(ll, 4),
        "conflict": round(con, 4), "financial": round(fin, 4),
        "marriage_priority": round(mp, 4),
    }
    total = round(sum(breakdown[k] * WEIGHTS[k] for k in WEIGHTS), 4)
    return total, breakdown


def build_reason(score: float, breakdown: dict[str, float]) -> str:
    top = sorted(breakdown.items(), key=lambda kv: kv[1], reverse=True)[:3]
    factors = ", ".join(f"{k} ({v:.2f})" for k, v in top)
    return f"Overall compatibility {score:.2f}; strongest alignment in {factors}."


# ── main ──────────────────────────────────────────────────────────────────────

async def main() -> None:
    print(f"Connecting to: {DATABASE_URL}")
    conn = await asyncpg.connect(DATABASE_URL)
    try:
        embedding_dim = await _get_db_embedding_dim(conn)
        print(f"Using embedding dimension: {embedding_dim}")
        now = datetime.now(UTC)
        demo_ids = [u["id"] for u in DEMO_USERS]

        # ── 1. Wipe existing demo data (idempotent) ────────────────────────
        print("Clearing existing demo data...")
        # Delete matches that involve demo users (cascades to conversations)
        await conn.execute(
            "DELETE FROM matches WHERE user_low = ANY($1::bigint[]) OR user_high = ANY($1::bigint[])",
            demo_ids,
        )
        # Delete events referencing demo users to satisfy FK constraints.
        await conn.execute(
            "DELETE FROM events WHERE user_id = ANY($1::bigint[]) OR target_user_id = ANY($1::bigint[])",
            demo_ids,
        )
        # Delete users (cascades to user_traits, user_embeddings, user_documents)
        await conn.execute(
            "DELETE FROM users WHERE id = ANY($1::bigint[])", demo_ids
        )

        # ── 2. Insert users ────────────────────────────────────────────────
        print("Inserting demo users...")
        for u in DEMO_USERS:
            await conn.execute(
                """
                INSERT INTO users (id, nickname, gender, age, location, onboarding_stage, created_at, updated_at)
                VALUES ($1, $2, $3, $4, $5, 'active', $6, $6)
                """,
                u["id"], u.get("nickname"), u["gender"], u["age"], u["location"], now,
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
        inserted_matches: dict[tuple[int, int], int] = {}  # (low, high) → match_id
        for i, uid_a in enumerate(ids):
            for uid_b in ids[i + 1:]:
                user_low = min(uid_a, uid_b)
                user_high = max(uid_a, uid_b)
                score, breakdown = compute_score(trait_by_user[uid_a], trait_by_user[uid_b])
                reason = build_reason(score, breakdown)
                import json
                row = await conn.fetchrow(
                    """
                    INSERT INTO matches
                        (user_low, user_high, score, status, score_breakdown,
                         ai_reason_text, confirmed_by_low, confirmed_by_high,
                         created_at, updated_at)
                    VALUES ($1,$2,$3,'pending',$4,$5,false,false,$6,$6)
                    RETURNING id
                    """,
                    user_low, user_high, score, json.dumps(breakdown), reason, now,
                )
                match_id = row["id"]
                inserted_matches[(user_low, user_high)] = match_id
                print(f"  match {user_low}↔{user_high}  score={score:.3f}  id={match_id}")

        # ── 7. Seed demo conversation for 101 ↔ 102 ───────────────────────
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

        # ── 8. Reset postgres sequences so new rows don't conflict ─────────
        print("Resetting sequences...")
        await conn.execute(
            "SELECT setval('users_id_seq', GREATEST((SELECT MAX(id) FROM users), 200))"
        )
        await conn.execute(
            "SELECT setval('matches_id_seq', GREATEST((SELECT MAX(id) FROM matches), 1))"
        )

        print("\nDemo seed complete!")
        print("Demo user IDs:", demo_ids)
        for u in DEMO_USERS:
            print(f"  User {u['id']}: {u['name']} — {u['location']}")
        print("\nQuick-select users 101~105 in the app header to switch personas.")
        print("User 101 (Sophia) should see strong matches with 102 and 105.")

    finally:
        await conn.close()


if __name__ == "__main__":
    asyncio.run(main())
