from __future__ import annotations

from typing import TYPE_CHECKING

from sqlalchemy import CheckConstraint, ForeignKey, Index, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base, utc_now_iso

if TYPE_CHECKING:
    from app.models.aws_account import AwsAccount, MockVPC
    from app.models.dns_record import DnsRecord


class HostedZone(Base):
    """AWS Route 53 Hosted Zone entity."""

    __tablename__ = "hosted_zones"
    __table_args__ = (
        UniqueConstraint(
            "account_id", "domain_name", "zone_type", name="uq_zone_account_domain_type"
        ),
        CheckConstraint("zone_type IN ('PUBLIC', 'PRIVATE')", name="ck_hosted_zones_type"),
        Index("idx_hosted_zones_account_domain", "account_id", "domain_name"),
        Index("idx_hosted_zones_account_type", "account_id", "zone_type"),
    )

    id: Mapped[str] = mapped_column(String(32), primary_key=True)
    account_id: Mapped[str] = mapped_column(
        String(12), ForeignKey("aws_accounts.id", ondelete="CASCADE"), nullable=False
    )
    domain_name: Mapped[str] = mapped_column(String(253), nullable=False)
    zone_type: Mapped[str] = mapped_column(String(16), nullable=False)
    comment: Mapped[str] = mapped_column(String(256), nullable=False, default="")
    vpc_id: Mapped[str | None] = mapped_column(
        String(32), ForeignKey("mock_vpcs.id", ondelete="SET NULL"), nullable=True
    )
    vpc_region: Mapped[str | None] = mapped_column(String(32), nullable=True)
    name_servers_json: Mapped[str] = mapped_column(Text, nullable=False)
    caller_reference: Mapped[str] = mapped_column(String(64), unique=True, nullable=False)
    created_at: Mapped[str] = mapped_column(Text, nullable=False, default=utc_now_iso)
    updated_at: Mapped[str] = mapped_column(Text, nullable=False, default=utc_now_iso)

    account: Mapped[AwsAccount] = relationship(back_populates="hosted_zones")
    vpc: Mapped[MockVPC | None] = relationship()
    records: Mapped[list[DnsRecord]] = relationship(
        back_populates="hosted_zone", cascade="all, delete-orphan"
    )
