"""Authentication, user profile, and settings persistence service."""

from __future__ import annotations

from sqlalchemy import or_
from sqlalchemy.orm import Session

from app.core.security import (
    hash_password,
    validate_password_strength,
    verify_password,
)
from app.database.models import User, UserSettings


def register_user(
    db: Session, email: str, username: str, full_name: str, password: str
) -> User:
    """Create a new user and default UserSettings row."""
    pwd_error = validate_password_strength(password)
    if pwd_error:
        raise ValueError(pwd_error)

    existing = (
        db.query(User)
        .filter(or_(User.email == email.lower(), User.username == username.strip()))
        .first()
    )
    if existing:
        if existing.email == email.lower():
            raise ValueError("An account with this email already exists.")
        raise ValueError("This username is already taken.")

    user = User(
        email=email.lower().strip(),
        username=username.strip(),
        full_name=full_name.strip(),
        password_hash=hash_password(password),
        role="user",
    )
    db.add(user)
    db.flush()

    db.add(UserSettings(user_id=user.id))
    db.commit()
    db.refresh(user)
    return user


def authenticate_user(db: Session, identifier: str, password: str) -> User | None:
    """Verify credentials by email or username."""
    ident = identifier.strip()
    user = (
        db.query(User)
        .filter(or_(User.email == ident.lower(), User.username == ident))
        .first()
    )
    if not user or not user.is_active:
        return None
    if not verify_password(password, user.password_hash):
        return None
    return user


def get_or_create_user_settings(db: Session, user_id: int) -> UserSettings:
    """Retrieve UserSettings row for authenticated user, creating defaults if missing."""
    settings = db.query(UserSettings).filter(UserSettings.user_id == user_id).first()
    if settings is None:
        settings = UserSettings(user_id=user_id)
        db.add(settings)
        db.commit()
        db.refresh(settings)
    return settings
