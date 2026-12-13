from __future__ import annotations

from sqlalchemy import CheckConstraint, ForeignKey, Index, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base, utc_now_iso


class HealthCheck(Base):
    """Simulated Route 53 health check persisted in SQLite (no live network probing)."""

    __tablename__ = "health_checks"
    __table_args__ = (
        CheckConstraint("protocol IN ('HTTP', 'HTTPS', 'TCP')", name="ck_hc_protocol"),
        CheckConstraint("status IN ('HEALTHY', 'UNHEALTHY')", name="ck_hc_status"),
        CheckConstraint("port BETWEEN 1 AND 65535", name="ck_hc_port"),
        CheckConstraint("request_interval IN (10, 30)", name="ck_hc_interval"),
        CheckConstraint("failure_threshold BETWEEN 1 AND 10", name="ck_hc_threshold"),
        Index("idx_health_checks_account", "account_id"),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True)
    account_id: Mapped[str] = mapped_column(
        String(12), ForeignKey("aws_accounts.id", ondelete="CASCADE"), nullable=False
    )
    name: Mapped[str] = mapped_column(String(128), nullable=False)
    protocol: Mapped[str] = mapped_column(String(8), nullable=False)
    target: Mapped[str] = mapped_column(String(255), nullable=False)
    port: Mapped[int] = mapped_column(Integer, nullable=False)
    resource_path: Mapped[str | None] = mapped_column(String(255), nullable=True)
    request_interval: Mapped[int] = mapped_column(Integer, nullable=False, default=30)
    failure_threshold: Mapped[int] = mapped_column(Integer, nullable=False, default=3)
    status: Mapped[str] = mapped_column(String(16), nullable=False, default="HEALTHY")
    created_at: Mapped[str] = mapped_column(Text, nullable=False, default=utc_now_iso)
    updated_at: Mapped[str] = mapped_column(Text, nullable=False, default=utc_now_iso)
