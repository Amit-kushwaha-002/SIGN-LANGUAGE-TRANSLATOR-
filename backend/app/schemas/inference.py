"""Inference, sentence building, and model status schemas."""

from __future__ import annotations

from typing import Any
from pydantic import BaseModel, Field, field_validator


class LandmarkPoint(BaseModel):
    x: float
    y: float
    z: float = 0.0


class HandPayload(BaseModel):
    handedness: str = Field(default="Right")
    landmarks: list[LandmarkPoint] = Field(min_length=21, max_length=21)


class StaticPredictRequest(BaseModel):
    hands: list[HandPayload] = Field(default_factory=list, max_length=2)
    confidence_threshold: float = Field(default=0.70, ge=0.1, le=0.99)
    cooldown_ms: int = Field(default=900, ge=0, le=5000)
    use_smoothing: bool = True


class DynamicPredictRequest(BaseModel):
    frames: list[list[HandPayload]] = Field(min_length=5, max_length=120)
    confidence_threshold: float = Field(default=0.70, ge=0.1, le=0.99)


class PredictionResponse(BaseModel):
    model_available: bool
    model_type: str
    detected_hands: int
    label: str | None = None
    confidence: float = 0.0
    is_confirmed: bool = False
    is_unknown: bool = False
    status_message: str
    top_candidates: list[dict[str, Any]] = Field(default_factory=list)


class SentenceModifyRequest(BaseModel):
    tokens: list[str] = Field(default_factory=list, max_length=500)
    action: str = Field(
        default="build",
        description="build | append | space | delete_last | clear | punctuate",
    )
    value: str = Field(default="", max_length=100)
    punctuation: str = Field(default=".", max_length=4)

    @field_validator("action")
    @classmethod
    def check_action(cls, v: str) -> str:
        allowed = {"build", "append", "space", "delete_last", "clear", "punctuate"}
        if v not in allowed:
            raise ValueError(f"Unsupported sentence action '{v}'")
        return v


class SentenceResponse(BaseModel):
    raw_sequence: list[str]
    constructed_text: str
    grammar_note: str


class TextToSignRequest(BaseModel):
    text: str = Field(min_length=1, max_length=1000)
    allow_fingerspelling_fallback: bool = True
    save_history: bool = False
    mode: str = Field(default="text_to_sign")


class SignStepAsset(BaseModel):
    token: str
    matched_sign_id: int | None = None
    word: str
    category: str | None = None
    match_type: str  # "verified_sign" | "fingerspelling_sign" | "unsupported"
    asset_type: str
    asset_path: str | None = None
    verification_status: str
    source: str = ""
    license: str = ""
    notes: str = ""


class TextToSignResponse(BaseModel):
    input_text: str
    note: str
    total_tokens: int
    available_assets_count: int
    steps: list[SignStepAsset]
