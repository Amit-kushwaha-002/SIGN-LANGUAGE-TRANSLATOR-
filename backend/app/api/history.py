"""Translation history CRUD and real statistics endpoints."""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.api.deps import ActorContext, get_current_actor
from app.database.models import Translation
from app.database.session import get_db
from app.schemas.history import (
    StatisticsResponse,
    TranslationCreateRequest,
    TranslationResponse,
)
from app.services.translation_service import (
    compute_statistics,
    create_translation_record,
    list_translations,
)

router = APIRouter(tags=["History & Statistics"])


@router.get("/api/history", response_model=list[TranslationResponse])
def get_history(
    mode: str = Query(default="all", max_length=32),
    search: str = Query(default="", max_length=120),
    date_from: str = Query(default="", max_length=40),
    date_to: str = Query(default="", max_length=40),
    limit: int = Query(default=100, ge=1, le=500),
    actor: ActorContext = Depends(get_current_actor),
    db: Session = Depends(get_db),
) -> list[TranslationResponse]:
    """Retrieve isolated translation history for current user or guest."""
    rows = list_translations(
        db,
        user_id=actor.user_id,
        guest_session_id=actor.guest_session_id,
        mode=mode,
        search=search,
        date_from=date_from,
        date_to=date_to,
        limit=limit,
    )
    return [TranslationResponse.model_validate(r) for r in rows]


@router.post("/api/history", response_model=TranslationResponse, status_code=status.HTTP_201_CREATED)
def add_history_record(
    payload: TranslationCreateRequest,
    actor: ActorContext = Depends(get_current_actor),
    db: Session = Depends(get_db),
) -> TranslationResponse:
    """Save a translation session record."""
    row = create_translation_record(
        db,
        user_id=actor.user_id,
        guest_session_id=actor.guest_session_id,
        mode=payload.mode,
        input_text=payload.input_text,
        recognized_sequence=payload.recognized_sequence,
        output_text=payload.output_text,
        confidence=payload.confidence,
        duration_ms=payload.duration_ms,
    )
    return TranslationResponse.model_validate(row)


@router.delete("/api/history/{history_id}")
def delete_history_record(
    history_id: int,
    actor: ActorContext = Depends(get_current_actor),
    db: Session = Depends(get_db),
) -> dict:
    """Delete a single translation record belonging to the current user or guest."""
    q = db.query(Translation).filter(Translation.id == history_id)
    if actor.user_id is not None:
        q = q.filter(Translation.user_id == actor.user_id)
    else:
        q = q.filter(Translation.guest_session_id == actor.guest_session_id)

    row = q.first()
    if row is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Translation record not found.",
        )
    db.delete(row)
    db.commit()
    return {"deleted": True, "id": history_id}


@router.delete("/api/history")
def clear_history(
    actor: ActorContext = Depends(get_current_actor),
    db: Session = Depends(get_db),
) -> dict:
    """Clear all translation records for the current user or guest."""
    q = db.query(Translation)
    if actor.user_id is not None:
        q = q.filter(Translation.user_id == actor.user_id)
    else:
        q = q.filter(Translation.guest_session_id == actor.guest_session_id)
    deleted_count = q.delete(synchronize_session=False)
    db.commit()
    return {"cleared": True, "deleted_count": deleted_count}


@router.get("/api/statistics", response_model=StatisticsResponse)
def get_statistics(
    actor: ActorContext = Depends(get_current_actor),
    db: Session = Depends(get_db),
) -> StatisticsResponse:
    """Return real aggregated statistics from stored user/guest records."""
    stats = compute_statistics(
        db,
        user_id=actor.user_id,
        guest_session_id=actor.guest_session_id,
    )
    return StatisticsResponse(**stats)
