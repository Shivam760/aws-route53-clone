from __future__ import annotations

from typing import TYPE_CHECKING

from sqlalchemy import ForeignKey, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base, utc_now_iso

if TYPE_CHECKING:
    from app.models.auth import IAMUser
    from app.models.hosted_zone import HostedZone


class AwsAccount(Base):
    """Mocked AWS Account metadata used for console context and resource ownership."""

    __tablename__ = "aws_accounts"

    id: Mapped[str] = mapped_column(String(12), primary_key=True)
    account_alias: Mapped[str] = mapped_column(String(64), unique=True, nullable=False)
    organization_id: Mapped[str] = mapped_column(String(32), nullable=False)
    billing_plan: Mapped[str] = mapped_column(
        Text, nullable=False, default="Enterprise Support (Mocked)"
    )
    created_at: Mapped[str] = mapped_column(Text, nullable=False, default=utc_now_iso)

    users: Mapped[list[IAMUser]] = relationship(
        back_populates="account", cascade="all, delete-orphan"
    )
    vpcs: Mapped[list[MockVPC]] = relationship(
        back_populates="account", cascade="all, delete-orphan"
    )
    hosted_zones: Mapped[list[HostedZone]] = relationship(
        back_populates="account", cascade="all, delete-orphan"
    )


class MockVPC(Base):
    """Mocked AWS VPC available for Private Hosted Zone association."""

    __tablename__ = "mock_vpcs"

    id: Mapped[str] = mapped_column(String(32), primary_key=True)
    account_id: Mapped[str] = mapped_column(
        String(12), ForeignKey("aws_accounts.id", ondelete="CASCADE"), nullable=False
    )
    region: Mapped[str] = mapped_column(String(32), nullable=False)
    name: Mapped[str] = mapped_column(String(128), nullable=False)
    cidr_block: Mapped[str] = mapped_column(String(32), nullable=False)

    account: Mapped[AwsAccount] = relationship(back_populates="vpcs")
