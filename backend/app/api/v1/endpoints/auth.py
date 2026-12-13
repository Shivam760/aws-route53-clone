from __future__ import annotations

from fastapi import APIRouter, Response

from app.api.v1.deps import CurrentAuth, DbSession
from app.core.config import get_settings
from app.schemas.auth import AuthSessionResponse, LoginRequest, MeResponse
from app.schemas.common import MessageResponse
from app.services.auth_service import AuthService

router = APIRouter(prefix="/auth", tags=["Authentication"])
auth_service = AuthService()


@router.get("/mock-context", summary="Get non-sensitive demo account context")
def get_mock_context() -> dict[str, object]:
    settings = get_settings()
    return {
        "sandbox_account": {
            "account_id": settings.demo_account_id,
            "account_alias": settings.demo_account_alias,
        },
        "demo_credentials": [
            {
                "principal_type": "IAM_USER",
                "account_identifier": settings.demo_account_alias,
                "username": "dns-admin",
                "password": settings.demo_iam_password,
            },
            {
                "principal_type": "ROOT",
                "email": "root@acme-cloud.io",
                "password": settings.demo_root_password,
            },
        ],
    }


@router.post("/login", response_model=AuthSessionResponse)
def login(
    payload: LoginRequest,
    response: Response,
    db: DbSession,
) -> AuthSessionResponse:
    settings = get_settings()
    auth_response, raw_token = auth_service.login(db, payload)
    response.set_cookie(
        key=settings.session_cookie_name,
        value=raw_token,
        httponly=True,
        samesite="lax",
        secure=settings.session_cookie_secure,
        path="/",
        max_age=settings.session_ttl_hours * 3600,
    )
    return auth_response


@router.post("/logout", response_model=MessageResponse)
def logout(response: Response, auth: CurrentAuth, db: DbSession) -> MessageResponse:
    settings = get_settings()
    auth_service.logout(db, auth.session)
    response.delete_cookie(
        key=settings.session_cookie_name,
        path="/",
        httponly=True,
        samesite="lax",
        secure=settings.session_cookie_secure,
    )
    return MessageResponse(message="Signed out of AWS Management Console.")


@router.get("/me", response_model=MeResponse)
def get_me(auth: CurrentAuth, db: DbSession) -> MeResponse:
    return auth_service.build_me_response(db, auth.user)
