"""Authentication endpoints using HTTP-only session cookies and guest mode."""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy.orm import Session

from app.api.deps import ActorContext, get_current_actor
from app.core.config import get_settings
from app.core.security import create_access_token, generate_guest_session_id
from app.database.session import get_db
from app.schemas.auth import (
    AuthSessionResponse,
    LoginRequest,
    RegisterRequest,
    UserResponse,
)
from app.services.auth_service import authenticate_user, register_user

router = APIRouter(prefix="/api/auth", tags=["Authentication"])


def _set_session_cookie(response: Response, token: str) -> None:
    settings = get_settings()
    response.set_cookie(
        key=settings.cookie_name,
        value=token,
        httponly=True,
        secure=settings.cookie_secure,
        samesite=settings.cookie_samesite,
        max_age=settings.access_token_expire_minutes * 60,
        path="/",
    )


@router.post("/register", response_model=AuthSessionResponse, status_code=status.HTTP_201_CREATED)
def register(
    payload: RegisterRequest,
    response: Response,
    db: Session = Depends(get_db),
) -> AuthSessionResponse:
    """Register a new account and establish an HTTP-only session cookie."""
    try:
        user = register_user(
            db,
            email=payload.email,
            username=payload.username,
            full_name=payload.full_name,
            password=payload.password,
        )
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc

    token = create_access_token(user.id, user.username)
    _set_session_cookie(response, token)
    return AuthSessionResponse(
        authenticated=True,
        mode="authenticated",
        user=UserResponse.model_validate(user),
    )


@router.post("/login", response_model=AuthSessionResponse)
def login(
    payload: LoginRequest,
    response: Response,
    db: Session = Depends(get_db),
) -> AuthSessionResponse:
    """Authenticate an existing user and set an HTTP-only session cookie."""
    user = authenticate_user(db, identifier=payload.identifier, password=payload.password)
    if user is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email/username or password.",
        )

    token = create_access_token(user.id, user.username)
    _set_session_cookie(response, token)
    return AuthSessionResponse(
        authenticated=True,
        mode="authenticated",
        user=UserResponse.model_validate(user),
    )


@router.post("/logout")
def logout(response: Response) -> dict:
    """Clear the active authentication cookie."""
    settings = get_settings()
    response.delete_cookie(key=settings.cookie_name, path="/")
    return {"logged_out": True}


@router.post("/guest", response_model=AuthSessionResponse)
def start_guest_session(response: Response) -> AuthSessionResponse:
    """Ensure a clean guest session cookie without registration."""
    settings = get_settings()
    response.delete_cookie(key=settings.cookie_name, path="/")
    guest_id = generate_guest_session_id()
    response.set_cookie(
        key=settings.guest_cookie_name,
        value=guest_id,
        httponly=True,
        secure=settings.cookie_secure,
        samesite=settings.cookie_samesite,
        max_age=60 * 60 * 24 * 30,
        path="/",
    )
    return AuthSessionResponse(
        authenticated=False,
        mode="guest",
        guest_session_id=guest_id,
        user=None,
    )


@router.get("/me", response_model=AuthSessionResponse)
def get_me(actor: ActorContext = Depends(get_current_actor)) -> AuthSessionResponse:
    """Return current user or guest session status."""
    if actor.user is not None:
        return AuthSessionResponse(
            authenticated=True,
            mode="authenticated",
            user=UserResponse.model_validate(actor.user),
        )
    return AuthSessionResponse(
        authenticated=False,
        mode="guest",
        guest_session_id=actor.guest_session_id,
        user=None,
    )
