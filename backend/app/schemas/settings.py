"""User accessibility, camera, speech, and recognition settings schemas."""

from __future__ import annotations

from pydantic import BaseModel, Field


class UserSettingsSchema(BaseModel):
    theme: str = Field(default="system", pattern=r"^(light|dark|system)$")
    font_size: str = Field(default="medium", pattern=r"^(small|medium|large)$")
    high_contrast: bool = False
    reduced_motion: bool = False
    confidence_threshold: float = Field(default=0.70, ge=0.1, le=0.99)
    recognition_cooldown_ms: int = Field(default=900, ge=0, le=5000)
    mirror_camera: bool = True
    preferred_voice: str = Field(default="", max_length=120)
    speech_rate: float = Field(default=1.0, ge=0.5, le=2.0)
    speech_volume: float = Field(default=1.0, ge=0.0, le=1.0)
    save_history: bool = True

    model_config = {"from_attributes": True}
