from __future__ import annotations

import json
import logging

from app.utils.logging import get_logger
from app.utils.request_context import clear_request_id, set_request_id


def test_logger_includes_structured_fields_and_request_id(caplog) -> None:
    logger = get_logger("tests.structured_logging")
    logger.propagate = True
    set_request_id("req_voice_123")

    try:
        with caplog.at_level(logging.INFO, logger="tests.structured_logging"):
            logger.info(
                "voice.turn.commit.accepted",
                extra={
                    "fields": {
                        "session_id": "vs_test_1",
                        "turn_id": "turn_2",
                        "sequence_no": 2,
                        "accepted": True,
                    }
                },
            )
    finally:
        clear_request_id()

    payload = json.loads(logger.handlers[0].formatter.format(caplog.records[0]))
    assert payload["message"] == "voice.turn.commit.accepted"
    assert payload["request_id"] == "req_voice_123"
    assert payload["session_id"] == "vs_test_1"
    assert payload["turn_id"] == "turn_2"
    assert payload["sequence_no"] == 2
    assert payload["accepted"] is True
