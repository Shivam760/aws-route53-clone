from __future__ import annotations

from dataclasses import dataclass
from typing import Annotated

from fastapi import Depends, Header, Request, status
from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.core.config import get_settings
from app.core.exceptions import AppError
from app.core.security import hash_session_token
from app.db.base import utc_now_iso
from app.db.session import get_db
from app.models import IAMUser, UserSession

DbSession = Annotated[Session, Depends(get_db)]


@dataclass(frozen=True)
class AuthContext:
    user: IAMUser
    session: UserSession


def extract_session_token(
    request: Request,
    authorization: str | None = Header(default=None),
) -> str | None:
    """Extract opaque session token from Authorization header or HttpOnly cookie."""
    if authorization and authorization.lower().startswith("bearer "):
        token = authorization[7:].strip()
        if token:
            return token

    cookie_name = get_settings().session_cookie_name
    cookie_token = request.cookies.get(cookie_name)
    if cookie_token:
        return cookie_token.strip()
    return None


def get_current_auth(
    db: DbSession,
    token: Annotated[str | None, Depends(extract_session_token)],
) -> AuthContext:
    """Validate opaque session token against SQLite user_sessions."""
    if not token:
        raise AppError(
            status_code=status.HTTP_401_UNAUTHORIZED,
            code="SESSION_MISSING",
            message="Authentication is required to access this resource.",
        )

    token_hash = hash_session_token(token)
    session = db.scalar(
        select(UserSession)
        .options(joinedload(UserSession.user))
        .where(UserSession.token_hash == token_hash)
    )

    if session is None or session.revoked_at is not None:
        raise AppError(
            status_code=status.HTTP_401_UNAUTHORIZED,
            code="SESSION_INVALID",
            message="Session is invalid or has been signed out.",
        )

    now = utc_now_iso()
    if session.expires_at <= now:
        raise AppError(
            status_code=status.HTTP_401_UNAUTHORIZED,
            code="SESSION_EXPIRED",
            message="Session has expired. Please sign in again.",
        )

    if session.user.is_active != 1:
        raise AppError(
            status_code=status.HTTP_403_FORBIDDEN,
            code="ACCOUNT_DISABLED",
            message="This IAM principal is disabled.",
        )

    session.last_seen_at = now
    db.commit()
    return AuthContext(user=session.user, session=session)


def get_current_user(
    auth: Annotated[AuthContext, Depends(get_current_auth)],
) -> IAMUser:
    return auth.user


CurrentAuth = Annotated[AuthContext, Depends(get_current_auth)]
CurrentUser = Annotated[IAMUser, Depends(get_current_user)]
