"""Translation history and statistics schemas."""

from __future__ import annotations

from datetime import datetime
from pydantic import BaseModel, Field


class TranslationCreateRequest(BaseModel):
    mode: str = Field(pattern=r"^(sign_to_text|text_to_sign|voice_to_sign)$")
    input_text: str = Field(default="", max_length=4000)
    recognized_sequence: list[str] | None = None
    output_text: str = Field(default="", max_length=4000)
    confidence: float | None = Field(default=None, ge=0.0, le=1.0)
    duration_ms: int | None = Field(default=None, ge=0)


class TranslationResponse(BaseModel):
    id: int
    mode: str
    input_text: str
    recognized_sequence: list[str] | None = None
    output_text: str
    confidence: float | None = None
    duration_ms: int | None = None
    created_at: datetime

    model_config = {"from_attributes": True}


class StatisticsResponse(BaseModel):
    total_translations: int
    by_mode: dict[str, int]
    average_confidence: float | None
    recent_daily_counts: list[dict]
    learning_completed_count: int
    learning_total_signs: int
    favorites_count: int
    quiz_attempts: int
    average_quiz_score_pct: float | None
