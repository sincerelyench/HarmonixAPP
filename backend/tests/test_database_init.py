from __future__ import annotations

from pathlib import Path

import pytest

from app.db import database


class _FakeConn:
    def __init__(self) -> None:
        self.executed: list[object] = []
        self.driver_connection = self

    async def execute(self, statement) -> None:
        self.executed.append(statement)

    async def get_raw_connection(self) -> "_FakeConn":
        return self

    async def exec_driver_sql(self, statement: str) -> None:
        self.executed.append(statement)


class _FakeBegin:
    def __init__(self, conn: _FakeConn) -> None:
        self._conn = conn

    async def __aenter__(self) -> _FakeConn:
        return self._conn

    async def __aexit__(self, exc_type, exc, tb) -> None:
        return None


class _FakeEngine:
    def __init__(self, conn: _FakeConn) -> None:
        self._conn = conn

    def begin(self) -> _FakeBegin:
        return _FakeBegin(self._conn)


@pytest.mark.asyncio
async def test_init_db_executes_repo_schema_sql(monkeypatch) -> None:
    conn = _FakeConn()
    monkeypatch.setattr(database, "engine", _FakeEngine(conn))

    await database.init_db()

    assert len(conn.executed) == 2
    assert str(conn.executed[0]) == "SELECT 1"
    schema_sql = Path(database.__file__).with_name("schema.sql").read_text(encoding="utf-8")
    assert str(conn.executed[1]) == schema_sql
