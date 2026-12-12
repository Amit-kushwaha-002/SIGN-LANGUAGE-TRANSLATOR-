"""Sign dictionary, favorites, learning progress, and quiz endpoints."""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.api.deps import ActorContext, get_current_actor
from app.database.models import QuizResult, Sign
from app.database.session import get_db
from app.schemas.signs import (
    PracticeUpdateRequest,
    QuizResultResponse,
    QuizSubmitRequest,
    SignResponse,
)
from app.services.sign_service import (
    get_sign_detail,
    list_signs,
    record_practice,
    save_quiz_result,
    toggle_favorite,
)

router = APIRouter(tags=["Signs & Learning"])


@router.get("/api/signs", response_model=list[SignResponse])
def get_signs(
    search: str = Query(default="", max_length=120),
    category: str = Query(default="all", max_length=48),
    letter: str = Query(default="all", max_length=8),
    favorites_only: bool = Query(default=False),
    actor: ActorContext = Depends(get_current_actor),
    db: Session = Depends(get_db),
) -> list[SignResponse]:
    """List ISL dictionary signs with search, category, and alphabetical filters."""
    rows = list_signs(
        db,
        user_id=actor.user_id,
        guest_session_id=actor.guest_session_id,
        search=search,
        category=category,
        letter=letter,
        favorites_only=favorites_only,
    )
    return [SignResponse(**r) for r in rows]


@router.get("/api/signs/{sign_id}", response_model=SignResponse)
def get_sign(
    sign_id: int,
    actor: ActorContext = Depends(get_current_actor),
    db: Session = Depends(get_db),
) -> SignResponse:
    """Get a single ISL sign detail record with verified asset metadata."""
    detail = get_sign_detail(
        db,
        sign_id=sign_id,
        user_id=actor.user_id,
        guest_session_id=actor.guest_session_id,
    )
    if detail is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Sign not found.")
    return SignResponse(**detail)


@router.post("/api/signs/{sign_id}/favorite")
def favorite_sign(
    sign_id: int,
    actor: ActorContext = Depends(get_current_actor),
    db: Session = Depends(get_db),
) -> dict:
    """Toggle bookmark/favorite status for an ISL sign."""
    exists = db.query(Sign.id).filter(Sign.id == sign_id).first()
    if exists is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Sign not found.")
    is_fav = toggle_favorite(
        db, sign_id=sign_id, user_id=actor.user_id, guest_session_id=actor.guest_session_id
    )
    return {"sign_id": sign_id, "is_favorite": is_fav}


@router.post("/api/learning/practice")
def update_learning_practice(
    payload: PracticeUpdateRequest,
    actor: ActorContext = Depends(get_current_actor),
    db: Session = Depends(get_db),
) -> dict:
    """Record a learning practice attempt for a sign."""
    exists = db.query(Sign.id).filter(Sign.id == payload.sign_id).first()
    if exists is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Sign not found.")
    row = record_practice(
        db,
        sign_id=payload.sign_id,
        status=payload.status,
        confidence=payload.confidence,
        user_id=actor.user_id,
        guest_session_id=actor.guest_session_id,
    )
    return {
        "sign_id": row.sign_id,
        "status": row.status,
        "practice_count": row.practice_count,
        "best_confidence": row.best_confidence,
        "last_practiced_at": row.last_practiced_at,
    }


@router.post("/api/learning/quiz", response_model=QuizResultResponse, status_code=status.HTTP_201_CREATED)
def submit_quiz(
    payload: QuizSubmitRequest,
    actor: ActorContext = Depends(get_current_actor),
    db: Session = Depends(get_db),
) -> QuizResultResponse:
    """Store a completed ISL quiz attempt."""
    row = save_quiz_result(
        db,
        category=payload.category,
        score=payload.score,
        total_questions=payload.total_questions,
        details=payload.details,
        user_id=actor.user_id,
        guest_session_id=actor.guest_session_id,
    )
    return QuizResultResponse.model_validate(row)


@router.get("/api/learning/quiz", response_model=list[QuizResultResponse])
def list_quiz_results(
    actor: ActorContext = Depends(get_current_actor),
    db: Session = Depends(get_db),
) -> list[QuizResultResponse]:
    """List quiz attempts for the active user or guest session."""
    q = db.query(QuizResult)
    if actor.user_id is not None:
        q = q.filter(QuizResult.user_id == actor.user_id)
    else:
        q = q.filter(QuizResult.guest_session_id == actor.guest_session_id)
    rows = q.order_by(QuizResult.created_at.desc()).limit(25).all()
    return [QuizResultResponse.model_validate(r) for r in rows]
