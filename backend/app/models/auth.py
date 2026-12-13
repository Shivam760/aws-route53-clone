from __future__ import annotations

from typing import TYPE_CHECKING

from sqlalchemy import CheckConstraint, ForeignKey, Index, Integer, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base, utc_now_iso

if TYPE_CHECKING:
    from app.models.aws_account import AwsAccount


class IAMUser(Base):
    """Mocked IAM User or AWS Account Root principal."""

    __tablename__ = "iam_users"
    __table_args__ = (
        UniqueConstraint("account_id", "username", name="uq_iam_users_account_username"),
        CheckConstraint("principal_type IN ('IAM_USER', 'ROOT')", name="ck_iam_principal_type"),
        CheckConstraint("is_active IN (0, 1)", name="ck_iam_is_active"),
        Index("idx_iam_users_account_id", "account_id"),
        Index("idx_iam_users_email", "email"),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True)
    account_id: Mapped[str] = mapped_column(
        String(12), ForeignKey("aws_accounts.id", ondelete="CASCADE"), nullable=False
    )
    username: Mapped[str] = mapped_column(String(64), nullable=False)
    email: Mapped[str] = mapped_column(String(255), nullable=False)
    display_name: Mapped[str] = mapped_column(String(128), nullable=False)
    principal_type: Mapped[str] = mapped_column(String(16), nullable=False)
    arn: Mapped[str] = mapped_column(Text, unique=True, nullable=False)
    role_label: Mapped[str] = mapped_column(Text, nullable=False)
    password_hash: Mapped[str] = mapped_column(Text, nullable=False)
    is_active: Mapped[int] = mapped_column(Integer, nullable=False, default=1)
    created_at: Mapped[str] = mapped_column(Text, nullable=False, default=utc_now_iso)

    account: Mapped[AwsAccount] = relationship(back_populates="users")
    sessions: Mapped[list[UserSession]] = relationship(
        back_populates="user", cascade="all, delete-orphan"
    )


class UserSession(Base):
    """Persistent session tokens backed by SQLite."""

    __tablename__ = "user_sessions"
    __table_args__ = (
        Index("idx_user_sessions_user_id", "user_id"),
        Index("idx_user_sessions_expires_at", "expires_at"),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True)
    token_hash: Mapped[str] = mapped_column(String(64), unique=True, nullable=False)
    user_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("iam_users.id", ondelete="CASCADE"), nullable=False
    )
    expires_at: Mapped[str] = mapped_column(Text, nullable=False)
    revoked_at: Mapped[str | None] = mapped_column(Text, nullable=True, default=None)
    created_at: Mapped[str] = mapped_column(Text, nullable=False, default=utc_now_iso)
    last_seen_at: Mapped[str] = mapped_column(Text, nullable=False, default=utc_now_iso)

    user: Mapped[IAMUser] = relationship(back_populates="sessions")
