from __future__ import annotations

import uuid
from datetime import UTC, datetime, timedelta

from fastapi import status
from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.exceptions import AppError
from app.core.security import generate_session_token, hash_session_token, verify_password
from app.db.base import utc_now_iso
from app.models import AuditLog, AwsAccount, IAMUser, MockVPC, UserSession
from app.schemas.auth import (
    AuthSessionResponse,
    AwsAccountOut,
    LoginRequest,
    MeResponse,
    MockVpcOut,
    PrincipalType,
    UserOut,
)


def _future_utc_iso(hours: int) -> str:
    return (
        (datetime.now(UTC) + timedelta(hours=hours))
        .replace(microsecond=0)
        .isoformat()
        .replace("+00:00", "Z")
    )


def _to_user_out(user: IAMUser) -> UserOut:
    principal_type: PrincipalType = "ROOT" if user.principal_type == "ROOT" else "IAM_USER"
    return UserOut(
        id=user.id,
        username=user.username,
        email=user.email,
        display_name=user.display_name,
        principal_type=principal_type,
        arn=user.arn,
        role_label=user.role_label,
    )


def _to_account_out(account: AwsAccount) -> AwsAccountOut:
    return AwsAccountOut(
        id=account.id,
        account_alias=account.account_alias,
        organization_id=account.organization_id,
        billing_plan=account.billing_plan,
    )


class AuthService:
    """Service layer for mocked AWS IAM authentication and persistent SQLite sessions."""

    def login(self, db: Session, payload: LoginRequest) -> tuple[AuthSessionResponse, str]:
        identifier = payload.username_or_email.strip()
        user: IAMUser | None = None

        if payload.principal_type == "IAM_USER":
            account_ref = (payload.account_identifier or "").strip()
            if not account_ref:
                raise AppError(
                    status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                    code="VALIDATION_ERROR",
                    message="Account ID or alias is required for IAM user sign-in.",
                    details=[
                        {
                            "field": "account_identifier",
                            "reason": "Provide a 12-digit AWS account ID or account alias.",
                        }
                    ],
                )
            account = db.scalar(
                select(AwsAccount).where(
                    or_(AwsAccount.id == account_ref, AwsAccount.account_alias == account_ref)
                )
            )
            if account is not None:
                user = db.scalar(
                    select(IAMUser).where(
                        IAMUser.account_id == account.id,
                        IAMUser.principal_type == "IAM_USER",
                        or_(IAMUser.username == identifier, IAMUser.email == identifier),
                    )
                )
        else:
            user = db.scalar(
                select(IAMUser).where(
                    IAMUser.principal_type == "ROOT",
                    or_(IAMUser.email == identifier, IAMUser.username == identifier),
                )
            )

        if user is None or not verify_password(payload.password, user.password_hash):
            raise AppError(
                status_code=status.HTTP_401_UNAUTHORIZED,
                code="INVALID_CREDENTIALS",
                message="Invalid AWS account, principal, or password.",
            )

        if user.is_active != 1:
            raise AppError(
                status_code=status.HTTP_403_FORBIDDEN,
                code="ACCOUNT_DISABLED",
                message="This IAM principal is disabled.",
            )

        account = db.scalar(select(AwsAccount).where(AwsAccount.id == user.account_id))
        if account is None:
            raise AppError(
                status_code=status.HTTP_401_UNAUTHORIZED,
                code="INVALID_CREDENTIALS",
                message="Associated AWS account not found.",
            )

        settings = get_settings()
        raw_token = generate_session_token()
        now = utc_now_iso()
        expires_at = _future_utc_iso(settings.session_ttl_hours)

        session = UserSession(
            id=str(uuid.uuid4()),
            token_hash=hash_session_token(raw_token),
            user_id=user.id,
            expires_at=expires_at,
            revoked_at=None,
            created_at=now,
            last_seen_at=now,
        )
        db.add(session)
        db.add(
            AuditLog(
                id=str(uuid.uuid4()),
                account_id=account.id,
                user_id=user.id,
                action="LOGIN",
                resource_type="AUTH_SESSION",
                resource_id=session.id,
                summary=f"{user.principal_type} '{user.username}' signed in.",
                created_at=now,
            )
        )
        db.commit()

        return (
            AuthSessionResponse(
                user=_to_user_out(user),
                account=_to_account_out(account),
                access_token=raw_token,
                expires_at=expires_at,
            ),
            raw_token,
        )

    def logout(self, db: Session, session: UserSession) -> None:
        now = utc_now_iso()
        session.revoked_at = now
        db.add(
            AuditLog(
                id=str(uuid.uuid4()),
                account_id=session.user.account_id,
                user_id=session.user_id,
                action="LOGOUT",
                resource_type="AUTH_SESSION",
                resource_id=session.id,
                summary=f"Principal '{session.user.username}' signed out.",
                created_at=now,
            )
        )
        db.commit()

    def build_me_response(self, db: Session, user: IAMUser) -> MeResponse:
        account = db.scalar(select(AwsAccount).where(AwsAccount.id == user.account_id))
        if account is None:
            raise AppError(
                status_code=status.HTTP_401_UNAUTHORIZED,
                code="SESSION_INVALID",
                message="Associated AWS account not found.",
            )
        vpcs = db.scalars(
            select(MockVPC).where(MockVPC.account_id == account.id).order_by(MockVPC.region)
        ).all()
        return MeResponse(
            user=_to_user_out(user),
            account=_to_account_out(account),
            available_vpcs=[
                MockVpcOut(
                    id=v.id,
                    region=v.region,
                    name=v.name,
                    cidr_block=v.cidr_block,
                )
                for v in vpcs
            ],
        )
