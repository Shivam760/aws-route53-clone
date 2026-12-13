from __future__ import annotations

from datetime import UTC, datetime

from sqlalchemy.orm import DeclarativeBase


def utc_now_iso() -> str:
    """Return current UTC timestamp formatted as ISO-8601 with trailing Z."""
    return datetime.now(UTC).replace(microsecond=0).isoformat().replace("+00:00", "Z")


class Base(DeclarativeBase):
    """Shared SQLAlchemy Declarative Base for all ORM models."""
