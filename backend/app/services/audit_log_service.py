from __future__ import annotations

import math

from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.models.audit_log import AuditLog
from app.schemas.audit_log import AuditLogOut
from app.schemas.common import PaginatedResponse


class AuditLogService:
    """Read-only queries over persisted SQLite console activity logs."""

    def list_logs(
        self,
        db: Session,
        account_id: str,
        *,
        search: str | None = None,
        page: int = 1,
        page_size: int = 20,
    ) -> PaginatedResponse[AuditLogOut]:
        filters = [AuditLog.account_id == account_id]
        if search:
            pattern = f"%{search.strip()}%"
            filters.append(
                or_(
                    AuditLog.action.ilike(pattern),
                    AuditLog.resource_type.ilike(pattern),
                    AuditLog.resource_id.ilike(pattern),
                    AuditLog.summary.ilike(pattern),
                )
            )

        total = db.scalar(select(func.count()).select_from(AuditLog).where(*filters)) or 0
        total_pages = math.ceil(total / page_size) if total > 0 else 0
        offset = (page - 1) * page_size

        rows = db.scalars(
            select(AuditLog)
            .where(*filters)
            .order_by(AuditLog.created_at.desc())
            .offset(offset)
            .limit(page_size)
        ).all()

        return PaginatedResponse[AuditLogOut](
            items=[AuditLogOut.model_validate(row) for row in rows],
            total=total,
            page=page,
            page_size=page_size,
            total_pages=total_pages,
        )
