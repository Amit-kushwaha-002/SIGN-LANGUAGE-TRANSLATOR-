"""FastAPI dependencies for resolving authenticated users and guest sessions."""

from __future__ import annotations

from dataclasses import dataclass
from fastapi import Depends, Header, HTTPException, Request, Response, status
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.security import decode_access_token, generate_guest_session_id
from app.database.models import User
from app.database.session import get_db


@dataclass
class ActorContext:
    user: User | None
    guest_session_id: str | None

    @property
    def user_id(self) -> int | None:
        return self.user.id if self.user else None


def get_current_actor(
    request: Request,
    response: Response,
    authorization: str | None = Header(default=None),
    x_guest_session: str | None = Header(default=None),
    db: Session = Depends(get_db),
) -> ActorContext:
    """Resolve authenticated user from HTTP-only cookie or Bearer token, or guest session."""
    settings = get_settings()
    token: str | None = request.cookies.get(settings.cookie_name)
    if not token and authorization and authorization.lower().startswith("bearer "):
        token = authorization.split(" ", 1)[1].strip()

    if token:
        payload = decode_access_token(token)
        if payload and "sub" in payload:
            try:
                user_id = int(payload["sub"])
            except ValueError:
                user_id = -1
            user = db.query(User).filter(User.id == user_id, User.is_active.is_(True)).first()
            if user is not None:
                return ActorContext(user=user, guest_session_id=None)

    guest_id = (
        (x_guest_session.strip() if x_guest_session else None)
        or request.cookies.get(settings.guest_cookie_name)
    )
    if not guest_id:
        guest_id = generate_guest_session_id()
        response.set_cookie(
            key=settings.guest_cookie_name,
            value=guest_id,
            httponly=True,
            secure=settings.cookie_secure,
            samesite=settings.cookie_samesite,
            max_age=60 * 60 * 24 * 30,
        )
    return ActorContext(user=None, guest_session_id=guest_id)


def require_authenticated_user(
    actor: ActorContext = Depends(get_current_actor),
) -> User:
    """Require an authenticated user account."""
    if actor.user is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required.",
        )
    return actor.user
