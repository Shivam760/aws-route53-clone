from __future__ import annotations

from typing import TYPE_CHECKING

from sqlalchemy import CheckConstraint, ForeignKey, Index, Integer, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base, utc_now_iso

if TYPE_CHECKING:
    from app.models.hosted_zone import HostedZone

SUPPORTED_RECORD_TYPES = ("A", "AAAA", "CNAME", "TXT", "MX", "NS", "PTR", "SRV", "CAA")


class DnsRecord(Base):
    """Route 53 Resource Record Set (RRSet) belonging to a Hosted Zone."""

    __tablename__ = "dns_records"
    __table_args__ = (
        UniqueConstraint(
            "hosted_zone_id",
            "name",
            "record_type",
            "routing_identifier",
            name="uq_dns_records_rrset",
        ),
        CheckConstraint(
            "record_type IN ('A', 'AAAA', 'CNAME', 'TXT', 'MX', 'NS', 'PTR', 'SRV', 'CAA')",
            name="ck_dns_records_type",
        ),
        CheckConstraint("ttl >= 0 AND ttl <= 2147483647", name="ck_dns_records_ttl"),
        CheckConstraint("routing_policy IN ('SIMPLE')", name="ck_dns_records_routing_policy"),
        CheckConstraint("is_system_default IN (0, 1)", name="ck_dns_records_system_default"),
        Index("idx_dns_records_zone_type_name", "hosted_zone_id", "record_type", "name"),
        Index("idx_dns_records_zone_created", "hosted_zone_id", "created_at"),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True)
    hosted_zone_id: Mapped[str] = mapped_column(
        String(32), ForeignKey("hosted_zones.id", ondelete="CASCADE"), nullable=False
    )
    name: Mapped[str] = mapped_column(String(253), nullable=False)
    record_type: Mapped[str] = mapped_column(String(16), nullable=False)
    ttl: Mapped[int] = mapped_column(Integer, nullable=False, default=300)
    routing_policy: Mapped[str] = mapped_column(String(16), nullable=False, default="SIMPLE")
    routing_identifier: Mapped[str] = mapped_column(String(64), nullable=False, default="")
    is_system_default: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    created_at: Mapped[str] = mapped_column(Text, nullable=False, default=utc_now_iso)
    updated_at: Mapped[str] = mapped_column(Text, nullable=False, default=utc_now_iso)

    hosted_zone: Mapped[HostedZone] = relationship(back_populates="records")
    values: Mapped[list[DnsRecordValue]] = relationship(
        back_populates="record",
        cascade="all, delete-orphan",
        order_by="DnsRecordValue.sort_order",
    )


class DnsRecordValue(Base):
    """Normalized value row for a DNS Resource Record Set."""

    __tablename__ = "dns_record_values"
    __table_args__ = (
        Index("idx_dns_record_values_record_order", "record_id", "sort_order"),
        Index("idx_dns_record_values_value", "value"),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True)
    record_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("dns_records.id", ondelete="CASCADE"), nullable=False
    )
    value: Mapped[str] = mapped_column(Text, nullable=False)
    sort_order: Mapped[int] = mapped_column(Integer, nullable=False, default=0)

    record: Mapped[DnsRecord] = relationship(back_populates="values")
