"""Unit tests for 合拍 empty-state insight (deterministic; no LLM)."""

from __future__ import annotations

import pytest
from pydantic import ValidationError

from app.schemas.match import MatchEmptyGapReason, MatchEmptyInsightResponse


@pytest.mark.smoke
def test_empty_insight_schema_accepts_placeholder() -> None:
    payload = MatchEmptyInsightResponse(
        user_id=101,
        fits_you_count=0,
        fits_you_count_label="暂无法统计（占位）",
        gap_reasons=[
            MatchEmptyGapReason(
                dimension="对方偏好",
                summary="对方侧偏好数据暂不足（占位）。",
                from_data=False,
            )
        ],
        understanding_shallow=True,
        source="placeholder",
        source_note="诚实占位",
        pool_size=0,
    )
    assert payload.fits_you_count == 0
    assert payload.source == "placeholder"
    assert payload.gap_reasons[0].from_data is False


def test_empty_insight_schema_rejects_bad_source() -> None:
    with pytest.raises(ValidationError):
        MatchEmptyInsightResponse(
            user_id=1,
            fits_you_count=0,
            fits_you_count_label="x",
            source="invented",  # type: ignore[arg-type]
        )
