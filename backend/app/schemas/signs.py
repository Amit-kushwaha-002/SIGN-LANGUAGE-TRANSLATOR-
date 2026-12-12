"""Sign dictionary, assets, favorites, and learning progress schemas."""

from __future__ import annotations

from datetime import datetime
from pydantic import BaseModel, Field


class SignAssetResponse(BaseModel):
    id: int
    asset_type: str
    asset_path: str | None
    source: str
    license: str
    verification_status: str
    notes: str

    model_config = {"from_attributes": True}


class SignResponse(BaseModel):
    id: int
    slug: str
    word: str
    language: str
    category: str
    alphabet_letter: str
    description: str
    hand_shape_notes: str
    two_handed: bool
    difficulty: str
    is_verified: bool
    is_favorite: bool = False
    progress_status: str = "not_started"
    practice_count: int = 0
    best_confidence: float | None = None
    assets: list[SignAssetResponse] = Field(default_factory=list)
    related_signs: list[dict] = Field(default_factory=list)


class PracticeUpdateRequest(BaseModel):
    sign_id: int
    status: str = Field(pattern=r"^(not_started|practicing|completed)$")
    confidence: float | None = Field(default=None, ge=0.0, le=1.0)


class QuizSubmitRequest(BaseModel):
    category: str = Field(default="all", max_length=48)
    score: int = Field(ge=0)
    total_questions: int = Field(ge=1, le=100)
    details: dict | None = None


class QuizResultResponse(BaseModel):
    id: int
    category: str
    score: int
    total_questions: int
    details_json: dict | None = None
    created_at: datetime

    model_config = {"from_attributes": True}
