from __future__ import annotations

from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.security import hash_session_token
from app.models import IAMUser, UserSession


def test_iam_login_sets_httponly_cookie_and_persists_session(
    seeded_client: TestClient, db_session: Session
) -> None:
    settings = get_settings()
    response = seeded_client.post(
        "/api/v1/auth/login",
        json={
            "principal_type": "IAM_USER",
            "account_identifier": settings.demo_account_alias,
            "username_or_email": "dns-admin",
            "password": settings.demo_iam_password,
        },
    )
    assert response.status_code == 200
    data = response.json()
    assert data["user"]["username"] == "dns-admin"
    assert data["account"]["id"] == settings.demo_account_id
    assert settings.session_cookie_name in response.cookies

    set_cookie_header = response.headers.get("set-cookie", "").lower()
    assert "httponly" in set_cookie_header
    assert "samesite=lax" in set_cookie_header

    token_hash = hash_session_token(data["access_token"])
    stored_session = db_session.scalar(
        select(UserSession).where(UserSession.token_hash == token_hash)
    )
    assert stored_session is not None
    assert stored_session.revoked_at is None

    me_res = seeded_client.get("/api/v1/auth/me")
    assert me_res.status_code == 200
    assert me_res.json()["user"]["username"] == "dns-admin"
    assert len(me_res.json()["available_vpcs"]) == 2


def test_root_login_succeeds(seeded_client: TestClient) -> None:
    settings = get_settings()
    response = seeded_client.post(
        "/api/v1/auth/login",
        json={
            "principal_type": "ROOT",
            "username_or_email": "root@acme-cloud.io",
            "password": settings.demo_root_password,
        },
    )
    assert response.status_code == 200
    assert response.json()["user"]["principal_type"] == "ROOT"


def test_invalid_credentials_return_401(seeded_client: TestClient) -> None:
    settings = get_settings()
    response = seeded_client.post(
        "/api/v1/auth/login",
        json={
            "principal_type": "IAM_USER",
            "account_identifier": settings.demo_account_alias,
            "username_or_email": "dns-admin",
            "password": "WrongPassword!",
        },
    )
    assert response.status_code == 401
    assert response.json()["error"]["code"] == "INVALID_CREDENTIALS"


def test_disabled_user_returns_403(seeded_client: TestClient, db_session: Session) -> None:
    settings = get_settings()
    user = db_session.scalar(select(IAMUser).where(IAMUser.username == "dns-admin"))
    assert user is not None
    user.is_active = 0
    db_session.commit()

    response = seeded_client.post(
        "/api/v1/auth/login",
        json={
            "principal_type": "IAM_USER",
            "account_identifier": settings.demo_account_alias,
            "username_or_email": "dns-admin",
            "password": settings.demo_iam_password,
        },
    )
    assert response.status_code == 403
    assert response.json()["error"]["code"] == "ACCOUNT_DISABLED"


def test_logout_revokes_session_and_blocks_me(auth_client: TestClient) -> None:
    logout_res = auth_client.post("/api/v1/auth/logout")
    assert logout_res.status_code == 200

    me_res = auth_client.get("/api/v1/auth/me")
    assert me_res.status_code == 401


def test_expired_session_returns_401(auth_client: TestClient, db_session: Session) -> None:
    session_row = db_session.scalar(select(UserSession))
    assert session_row is not None
    session_row.expires_at = "2020-01-01T00:00:00Z"
    db_session.commit()

    me_res = auth_client.get("/api/v1/auth/me")
    assert me_res.status_code == 401
    assert me_res.json()["error"]["code"] == "SESSION_EXPIRED"


def test_protected_endpoints_require_authentication(seeded_client: TestClient) -> None:
    res = seeded_client.get("/api/v1/hosted-zones")
    assert res.status_code == 401
    assert res.json()["error"]["code"] == "SESSION_MISSING"
