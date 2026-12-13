from __future__ import annotations

from sqlalchemy import CheckConstraint, ForeignKey, Index, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base, utc_now_iso


class TrafficPolicy(Base):
    """Simulated Route 53 traffic policy document persisted in SQLite."""

    __tablename__ = "traffic_policies"
    __table_args__ = (
        CheckConstraint(
            "routing_strategy IN ('SIMPLE', 'WEIGHTED', 'LATENCY', 'FAILOVER', 'GEOLOCATION')",
            name="ck_tp_strategy",
        ),
        CheckConstraint("version >= 1", name="ck_tp_version"),
        Index("idx_traffic_policies_account", "account_id"),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True)
    account_id: Mapped[str] = mapped_column(
        String(12), ForeignKey("aws_accounts.id", ondelete="CASCADE"), nullable=False
    )
    name: Mapped[str] = mapped_column(String(128), nullable=False)
    routing_strategy: Mapped[str] = mapped_column(String(16), nullable=False)
    version: Mapped[int] = mapped_column(Integer, nullable=False, default=1)
    document_json: Mapped[str] = mapped_column(Text, nullable=False)
    comment: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[str] = mapped_column(Text, nullable=False, default=utc_now_iso)
    updated_at: Mapped[str] = mapped_column(Text, nullable=False, default=utc_now_iso)
