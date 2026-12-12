"""REST endpoints for static/dynamic sign prediction, sentence building, and text-to-sign."""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.api.deps import ActorContext, get_current_actor
from app.database.session import get_db
from app.ml.model_manager import model_manager
from app.ml.sentence_builder import apply_sentence_action
from app.schemas.inference import (
    DynamicPredictRequest,
    PredictionResponse,
    SentenceModifyRequest,
    SentenceResponse,
    StaticPredictRequest,
    TextToSignRequest,
    TextToSignResponse,
)
from app.services.sign_service import translate_text_to_sign_steps
from app.services.translation_service import create_translation_record

router = APIRouter(tags=["Inference & Translation"])


@router.post("/api/predict/static", response_model=PredictionResponse)
def predict_static(payload: StaticPredictRequest) -> PredictionResponse:
    """Run static ISL recognition on extracted 21-point hand landmarks."""
    hands_raw = [h.model_dump() for h in payload.hands]
    try:
        res = model_manager.predict_static(
            hands_raw,
            confidence_threshold=payload.confidence_threshold,
            cooldown_ms=payload.cooldown_ms,
            smoother=None,
        )
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=str(exc)
        ) from exc
    return PredictionResponse(**res)


@router.post("/api/predict/dynamic", response_model=PredictionResponse)
def predict_dynamic(payload: DynamicPredictRequest) -> PredictionResponse:
    """Run dynamic LSTM/GRU recognition on a sequence of hand landmark frames."""
    frames_raw = [[h.model_dump() for h in frame] for frame in payload.frames]
    try:
        res = model_manager.predict_dynamic(
            frames_raw,
            confidence_threshold=payload.confidence_threshold,
        )
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=str(exc)
        ) from exc
    return PredictionResponse(**res)


@router.post("/api/sentence/build", response_model=SentenceResponse)
def build_sentence(payload: SentenceModifyRequest) -> SentenceResponse:
    """Deterministically assemble and edit confirmed sign tokens into text."""
    result = apply_sentence_action(
        tokens=payload.tokens,
        action=payload.action,
        value=payload.value,
        punctuation=payload.punctuation,
    )
    return SentenceResponse(**result)


@router.post("/api/translate/text", response_model=TextToSignResponse)
def translate_text(
    payload: TextToSignRequest,
    actor: ActorContext = Depends(get_current_actor),
    db: Session = Depends(get_db),
) -> TextToSignResponse:
    """Translate text or voice transcript into verified ISL sign sequence steps."""
    result = translate_text_to_sign_steps(
        db,
        text=payload.text,
        allow_fingerspelling_fallback=payload.allow_fingerspelling_fallback,
    )

    if payload.save_history:
        mode = payload.mode if payload.mode in {"text_to_sign", "voice_to_sign"} else "text_to_sign"
        create_translation_record(
            db,
            user_id=actor.user_id,
            guest_session_id=actor.guest_session_id,
            mode=mode,
            input_text=payload.text,
            recognized_sequence=[s["word"] for s in result["steps"]],
            output_text=" -> ".join(s["word"] for s in result["steps"]),
            confidence=None,
            duration_ms=None,
        )

    return TextToSignResponse(**result)
