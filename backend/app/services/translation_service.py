"""Translation history persistence and genuine statistics calculation."""

from __future__ import annotations

from collections import Counter
from datetime import datetime
from sqlalchemy.orm import Session

from app.database.models import (
    Favorite,
    LearningProgress,
    QuizResult,
    Sign,
    Translation,
)


def _owner_filter(model, user_id: int | None, guest_session_id: str | None):
    if user_id is not None:
        return model.user_id == user_id
    return model.guest_session_id == guest_session_id


def create_translation_record(
    db: Session,
    user_id: int | None,
    guest_session_id: str | None,
    mode: str,
    input_text: str,
    recognized_sequence: list[str] | None,
    output_text: str,
    confidence: float | None,
    duration_ms: int | None,
) -> Translation:
    """Store a translation session record in SQLite."""
    row = Translation(
        user_id=user_id,
        guest_session_id=None if user_id is not None else guest_session_id,
        mode=mode,
        input_text=input_text,
        recognized_sequence=recognized_sequence,
        output_text=output_text,
        confidence=confidence,
        duration_ms=duration_ms,
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    return row


def list_translations(
    db: Session,
    user_id: int | None,
    guest_session_id: str | None,
    mode: str = "",
    search: str = "",
    date_from: str = "",
    date_to: str = "",
    limit: int = 100,
) -> list[Translation]:
    """Query isolated user/guest translation history with filters."""
    if user_id is None and not guest_session_id:
        return []

    q = db.query(Translation).filter(_owner_filter(Translation, user_id, guest_session_id))
    if mode and mode != "all":
        q = q.filter(Translation.mode == mode)
    if search:
        term = f"%{search.strip()}%"
        q = q.filter(Translation.input_text.ilike(term) | Translation.output_text.ilike(term))
    if date_from:
        try:
            dt_from = datetime.fromisoformat(date_from)
            q = q.filter(Translation.created_at >= dt_from)
        except ValueError:
            pass
    if date_to:
        try:
            dt_to = datetime.fromisoformat(date_to)
            q = q.filter(Translation.created_at <= dt_to)
        except ValueError:
            pass

    return q.order_by(Translation.created_at.desc()).limit(limit).all()


def compute_statistics(
    db: Session,
    user_id: int | None,
    guest_session_id: str | None,
) -> dict:
    """Compute real statistics strictly from stored database rows (zero fake numbers)."""
    total_signs = db.query(Sign).count()
    if user_id is None and not guest_session_id:
        return {
            "total_translations": 0,
            "by_mode": {"sign_to_text": 0, "text_to_sign": 0, "voice_to_sign": 0},
            "average_confidence": None,
            "recent_daily_counts": [],
            "learning_completed_count": 0,
            "learning_total_signs": total_signs,
            "favorites_count": 0,
            "quiz_attempts": 0,
            "average_quiz_score_pct": None,
        }

    records = (
        db.query(Translation)
        .filter(_owner_filter(Translation, user_id, guest_session_id))
        .order_by(Translation.created_at.asc())
        .all()
    )
    by_mode = {"sign_to_text": 0, "text_to_sign": 0, "voice_to_sign": 0}
    confidences: list[float] = []
    daily_counts: Counter[str] = Counter()

    for rec in records:
        by_mode[rec.mode] = by_mode.get(rec.mode, 0) + 1
        if rec.confidence is not None:
            confidences.append(float(rec.confidence))
        day_str = rec.created_at.strftime("%Y-%m-%d")
        daily_counts[day_str] += 1

    completed_count = (
        db.query(LearningProgress)
        .filter(
            _owner_filter(LearningProgress, user_id, guest_session_id),
            LearningProgress.status == "completed",
        )
        .count()
    )
    favorites_count = (
        db.query(Favorite)
        .filter(_owner_filter(Favorite, user_id, guest_session_id))
        .count()
    )
    quizzes = (
        db.query(QuizResult)
        .filter(_owner_filter(QuizResult, user_id, guest_session_id))
        .all()
    )
    avg_quiz = (
        round(sum((q.score / q.total_questions) * 100.0 for q in quizzes) / len(quizzes), 1)
        if quizzes
        else None
    )

    return {
        "total_translations": len(records),
        "by_mode": by_mode,
        "average_confidence": (
            round(sum(confidences) / len(confidences), 4) if confidences else None
        ),
        "recent_daily_counts": [
            {"date": day, "count": cnt} for day, cnt in sorted(daily_counts.items())[-14:]
        ],
        "learning_completed_count": completed_count,
        "learning_total_signs": total_signs,
        "favorites_count": favorites_count,
        "quiz_attempts": len(quizzes),
        "average_quiz_score_pct": avg_quiz,
    }
