"""
Purge demo / test personas from Harmonix Postgres.

Product decision (HX-19): remove seeded match test accounts and quick-switch
personas 101–115. This script **only deletes** — it does not re-seed.

Deletes:
  - users with id 101–115
  - users whose openid is ``101``…``115`` or ``demo_101``…``demo_115``
  - matches / events that reference those user ids

Non-demo users are preserved. Openids that only collided with demo codes on
non-demo rows are left alone (they are real accounts).

Usage:
    make backend-seed          # alias → purge
    make backend-purge-demo
    . .venv/bin/activate && python backend/scripts/seed_demo.py

    # Tokyo / production (coordinator SSH; workers do not SSH):
    # See docs/purge-demo-users.md
"""

from __future__ import annotations

import asyncio
import os
from datetime import UTC, datetime

import asyncpg

DATABASE_URL = os.getenv(
    "DATABASE_URL", "postgresql://harmonix:harmonix@localhost:5432/harmonix"
).replace("postgresql+asyncpg://", "postgresql://").replace("+asyncpg", "")

DEMO_ID_MIN = 101
DEMO_ID_MAX = 115


def _demo_ids() -> list[int]:
    return list(range(DEMO_ID_MIN, DEMO_ID_MAX + 1))


def _demo_openids(ids: list[int]) -> list[str]:
    return [str(i) for i in ids] + [f"demo_{i}" for i in ids]


async def purge_demo_users(conn: asyncpg.Connection) -> dict[str, int | str]:
    ids = _demo_ids()
    openids = _demo_openids(ids)
    now = datetime.now(UTC).isoformat()

    # Resolve every row we will delete (by id or legacy demo openid).
    rows = await conn.fetch(
        """
        SELECT id, openid, nickname
          FROM users
         WHERE id = ANY($1::bigint[])
            OR openid = ANY($2::text[])
        """,
        ids,
        openids,
    )
    target_ids = sorted({int(r["id"]) for r in rows})
    if not target_ids:
        print("No demo users found (ids 101–115 / openids 101–115 / demo_*). Nothing to purge.")
        return {"deleted_users": 0, "deleted_matches": 0, "at": now}

    print(f"Purging {len(target_ids)} demo user(s): {target_ids}")
    for r in rows:
        print(f"  - id={r['id']} openid={r['openid']!r} nickname={r['nickname']!r}")

    await conn.execute(
        "UPDATE users SET heartbeat_match_id = NULL WHERE id = ANY($1::bigint[])",
        target_ids,
    )

    match_result = await conn.execute(
        """
        DELETE FROM matches
         WHERE user_low = ANY($1::bigint[])
            OR user_high = ANY($1::bigint[])
        """,
        target_ids,
    )
    # asyncpg returns e.g. "DELETE 12"
    deleted_matches = int(str(match_result).split()[-1]) if match_result else 0

    await conn.execute(
        """
        DELETE FROM events
         WHERE user_id = ANY($1::bigint[])
            OR target_user_id = ANY($1::bigint[])
        """,
        target_ids,
    )

    user_result = await conn.execute(
        "DELETE FROM users WHERE id = ANY($1::bigint[])",
        target_ids,
    )
    deleted_users = int(str(user_result).split()[-1]) if user_result else 0

    print(f"Deleted matches≈{deleted_matches}, users={deleted_users}")
    return {
        "deleted_users": deleted_users,
        "deleted_matches": deleted_matches,
        "at": now,
    }


async def main() -> None:
    print(f"Connecting to: {DATABASE_URL}")
    print("Mode: PURGE ONLY (no re-seed of 101–115).")
    conn = await asyncpg.connect(DATABASE_URL)
    try:
        await purge_demo_users(conn)
        print("Done. Demo personas will not be recreated by this script.")
    finally:
        await conn.close()


if __name__ == "__main__":
    asyncio.run(main())
