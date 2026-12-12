"""Sign dictionary, verified asset mapping, favorites, and learning services."""

from __future__ import annotations

import re
from datetime import datetime, timezone
from sqlalchemy.orm import Session, joinedload

from app.database.models import Favorite, LearningProgress, QuizResult, Sign


def _owner_filter(model, user_id: int | None, guest_session_id: str | None):
    if user_id is not None:
        return model.user_id == user_id
    return model.guest_session_id == guest_session_id


def list_signs(
    db: Session,
    user_id: int | None,
    guest_session_id: str | None,
    search: str = "",
    category: str = "",
    letter: str = "",
    favorites_only: bool = False,
) -> list[dict]:
    """Query structured ISL signs with asset metadata and user progress/favorites."""
    query = db.query(Sign).options(joinedload(Sign.assets))
    if category and category != "all":
        query = query.filter(Sign.category == category)
    if letter and letter != "all":
        query = query.filter(Sign.alphabet_letter == letter.upper())
    if search:
        term = f"%{search.strip()}%"
        query = query.filter(
            Sign.word.ilike(term) | Sign.description.ilike(term) | Sign.category.ilike(term)
        )

    signs = query.order_by(Sign.category.asc(), Sign.word.asc()).all()

    fav_ids: set[int] = set()
    prog_map: dict[int, LearningProgress] = {}
    if user_id is not None or guest_session_id:
        fav_rows = (
            db.query(Favorite.sign_id)
            .filter(_owner_filter(Favorite, user_id, guest_session_id))
            .all()
        )
        fav_ids = {sid for (sid,) in fav_rows}

        prog_rows = (
            db.query(LearningProgress)
            .filter(_owner_filter(LearningProgress, user_id, guest_session_id))
            .all()
        )
        prog_map = {p.sign_id: p for p in prog_rows}

    results: list[dict] = []
    for s in signs:
        is_fav = s.id in fav_ids
        if favorites_only and not is_fav:
            continue
        prog = prog_map.get(s.id)
        results.append(
            {
                "id": s.id,
                "slug": s.slug,
                "word": s.word,
                "language": s.language,
                "category": s.category,
                "alphabet_letter": s.alphabet_letter,
                "description": s.description,
                "hand_shape_notes": s.hand_shape_notes,
                "two_handed": s.two_handed,
                "difficulty": s.difficulty,
                "is_verified": s.is_verified,
                "is_favorite": is_fav,
                "progress_status": prog.status if prog else "not_started",
                "practice_count": prog.practice_count if prog else 0,
                "best_confidence": prog.best_confidence if prog else None,
                "assets": [
                    {
                        "id": a.id,
                        "asset_type": a.asset_type,
                        "asset_path": a.asset_path,
                        "source": a.source,
                        "license": a.license,
                        "verification_status": a.verification_status,
                        "notes": a.notes,
                    }
                    for a in s.assets
                ],
                "related_signs": [],
            }
        )
    return results


def get_sign_detail(
    db: Session,
    sign_id: int,
    user_id: int | None,
    guest_session_id: str | None,
) -> dict | None:
    """Fetch detailed sign record plus related verified signs in the same category."""
    sign = (
        db.query(Sign)
        .options(joinedload(Sign.assets))
        .filter(Sign.id == sign_id)
        .first()
    )
    if sign is None:
        return None

    is_fav = False
    prog = None
    if user_id is not None or guest_session_id:
        is_fav = (
            db.query(Favorite)
            .filter(
                _owner_filter(Favorite, user_id, guest_session_id),
                Favorite.sign_id == sign.id,
            )
            .first()
            is not None
        )
        prog = (
            db.query(LearningProgress)
            .filter(
                _owner_filter(LearningProgress, user_id, guest_session_id),
                LearningProgress.sign_id == sign.id,
            )
            .first()
        )

    related = (
        db.query(Sign)
        .filter(Sign.category == sign.category, Sign.id != sign.id)
        .order_by(Sign.word.asc())
        .limit(6)
        .all()
    )

    return {
        "id": sign.id,
        "slug": sign.slug,
        "word": sign.word,
        "language": sign.language,
        "category": sign.category,
        "alphabet_letter": sign.alphabet_letter,
        "description": sign.description,
        "hand_shape_notes": sign.hand_shape_notes,
        "two_handed": sign.two_handed,
        "difficulty": sign.difficulty,
        "is_verified": sign.is_verified,
        "is_favorite": is_fav,
        "progress_status": prog.status if prog else "not_started",
        "practice_count": prog.practice_count if prog else 0,
        "best_confidence": prog.best_confidence if prog else None,
        "assets": [
            {
                "id": a.id,
                "asset_type": a.asset_type,
                "asset_path": a.asset_path,
                "source": a.source,
                "license": a.license,
                "verification_status": a.verification_status,
                "notes": a.notes,
            }
            for a in sign.assets
        ],
        "related_signs": [
            {"id": r.id, "slug": r.slug, "word": r.word, "category": r.category}
            for r in related
        ],
    }


def toggle_favorite(
    db: Session,
    sign_id: int,
    user_id: int | None,
    guest_session_id: str | None,
) -> bool:
    """Toggle sign bookmark for current user or guest session. Returns new state."""
    existing = (
        db.query(Favorite)
        .filter(
            _owner_filter(Favorite, user_id, guest_session_id),
            Favorite.sign_id == sign_id,
        )
        .first()
    )
    if existing:
        db.delete(existing)
        db.commit()
        return False

    db.add(
        Favorite(
            user_id=user_id,
            guest_session_id=None if user_id is not None else guest_session_id,
            sign_id=sign_id,
        )
    )
    db.commit()
    return True


def record_practice(
    db: Session,
    sign_id: int,
    status: str,
    confidence: float | None,
    user_id: int | None,
    guest_session_id: str | None,
) -> LearningProgress:
    """Update learning progress for a sign."""
    row = (
        db.query(LearningProgress)
        .filter(
            _owner_filter(LearningProgress, user_id, guest_session_id),
            LearningProgress.sign_id == sign_id,
        )
        .first()
    )
    if row is None:
        row = LearningProgress(
            user_id=user_id,
            guest_session_id=None if user_id is not None else guest_session_id,
            sign_id=sign_id,
            status=status,
            practice_count=1,
            best_confidence=confidence,
            last_practiced_at=datetime.now(timezone.utc),
        )
        db.add(row)
    else:
        row.status = status
        row.practice_count += 1
        row.last_practiced_at = datetime.now(timezone.utc)
        if confidence is not None and (
            row.best_confidence is None or confidence > row.best_confidence
        ):
            row.best_confidence = confidence

    db.commit()
    db.refresh(row)
    return row


def save_quiz_result(
    db: Session,
    category: str,
    score: int,
    total_questions: int,
    details: dict | None,
    user_id: int | None,
    guest_session_id: str | None,
) -> QuizResult:
    """Persist quiz attempt."""
    row = QuizResult(
        user_id=user_id,
        guest_session_id=None if user_id is not None else guest_session_id,
        category=category,
        score=min(score, total_questions),
        total_questions=total_questions,
        details_json=details,
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    return row


def translate_text_to_sign_steps(
    db: Session, text: str, allow_fingerspelling_fallback: bool = True
) -> dict:
    """Map English text tokens to verified ISL sign assets or explicit unsupported states.

    Clearly distinguishes word-by-word sign playback from full natural ISL grammar.
    """
    signs = db.query(Sign).options(joinedload(Sign.assets)).all()
    word_map: dict[str, Sign] = {s.word.lower(): s for s in signs}

    # Try greedy multi-word phrase matching (e.g. "thank you", "good morning", "how are you")
    cleaned = re.sub(r"[^\w\s?]", " ", text.strip())
    raw_words = [w for w in cleaned.split() if w]

    steps: list[dict] = []
    idx = 0
    while idx < len(raw_words):
        matched_sign: Sign | None = None
        matched_span = 1
        matched_token = raw_words[idx]

        for span in (3, 2, 1):
            if idx + span <= len(raw_words):
                phrase = " ".join(raw_words[idx : idx + span]).lower().rstrip("?")
                if phrase in word_map:
                    matched_sign = word_map[phrase]
                    matched_span = span
                    matched_token = " ".join(raw_words[idx : idx + span])
                    break
                if (phrase + "?") in word_map:
                    matched_sign = word_map[phrase + "?"]
                    matched_span = span
                    matched_token = " ".join(raw_words[idx : idx + span])
                    break

        if matched_sign is not None:
            asset = matched_sign.assets[0] if matched_sign.assets else None
            steps.append(
                {
                    "token": matched_token,
                    "matched_sign_id": matched_sign.id,
                    "word": matched_sign.word,
                    "category": matched_sign.category,
                    "match_type": "verified_sign",
                    "asset_type": asset.asset_type if asset else "none",
                    "asset_path": asset.asset_path if asset else None,
                    "verification_status": asset.verification_status if asset else "unavailable",
                    "source": asset.source if asset else "",
                    "license": asset.license if asset else "",
                    "notes": asset.notes if asset else "",
                }
            )
            idx += matched_span
            continue

        # Fallback: check fingerspelling assets ONLY if verified fingerspelling assets exist
        word_token = raw_words[idx]
        if allow_fingerspelling_fallback:
            for ch in word_token.upper():
                alpha_sign = word_map.get(ch.lower())
                if alpha_sign and alpha_sign.assets:
                    asset = alpha_sign.assets[0]
                    if asset.verification_status == "verified" and asset.asset_path:
                        steps.append(
                            {
                                "token": ch,
                                "matched_sign_id": alpha_sign.id,
                                "word": alpha_sign.word,
                                "category": alpha_sign.category,
                                "match_type": "fingerspelling_sign",
                                "asset_type": asset.asset_type,
                                "asset_path": asset.asset_path,
                                "verification_status": asset.verification_status,
                                "source": asset.source,
                                "license": asset.license,
                                "notes": asset.notes,
                            }
                        )
                        continue
                steps.append(
                    {
                        "token": word_token if len(word_token) == 1 else f"{word_token} ({ch})",
                        "matched_sign_id": alpha_sign.id if alpha_sign else None,
                        "word": ch,
                        "category": "alphabets",
                        "match_type": "unsupported",
                        "asset_type": "none",
                        "asset_path": None,
                        "verification_status": "unavailable",
                        "source": "SignBridge AI ISL Registry",
                        "license": "",
                        "notes": f"No verified ISL fingerspelling asset for '{ch}' is bundled yet.",
                    }
                )
        else:
            steps.append(
                {
                    "token": word_token,
                    "matched_sign_id": None,
                    "word": word_token,
                    "category": None,
                    "match_type": "unsupported",
                    "asset_type": "none",
                    "asset_path": None,
                    "verification_status": "unavailable",
                    "source": "SignBridge AI ISL Registry",
                    "license": "",
                    "notes": f"No verified ISL sign entry or asset available for '{word_token}'.",
                }
            )
        idx += 1

    available_count = sum(
        1 for st in steps if st["verification_status"] == "verified" and st["asset_path"]
    )
    return {
        "input_text": text,
        "note": (
            "Word-by-word ISL sign asset lookup (not full natural ISL syntactic translation). "
            "Only verified ISL assets are marked playable."
        ),
        "total_tokens": len(steps),
        "available_assets_count": available_count,
        "steps": steps,
    }
