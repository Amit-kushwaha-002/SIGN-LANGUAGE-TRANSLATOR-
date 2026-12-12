"""User settings and accessibility preferences endpoints."""

from __future__ import annotations

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.api.deps import ActorContext, get_current_actor
from app.database.session import get_db
from app.schemas.settings import UserSettingsSchema
from app.services.auth_service import get_or_create_user_settings

router = APIRouter(prefix="/api/settings", tags=["Settings"])


@router.get("", response_model=UserSettingsSchema)
def get_settings_endpoint(
    actor: ActorContext = Depends(get_current_actor),
    db: Session = Depends(get_db),
) -> UserSettingsSchema:
    """Return saved settings for authenticated users or sensible defaults for guests."""
    if actor.user is None:
        return UserSettingsSchema()
    row = get_or_create_user_settings(db, actor.user.id)
    return UserSettingsSchema.model_validate(row)


@router.put("", response_model=UserSettingsSchema)
def update_settings_endpoint(
    payload: UserSettingsSchema,
    actor: ActorContext = Depends(get_current_actor),
    db: Session = Depends(get_db),
) -> UserSettingsSchema:
    """Persist settings for authenticated users (guests persist locally in browser)."""
    if actor.user is None:
        return payload

    row = get_or_create_user_settings(db, actor.user.id)
    for field, val in payload.model_dump().items():
        setattr(row, field, val)
    db.commit()
    db.refresh(row)
    return UserSettingsSchema.model_validate(row)
