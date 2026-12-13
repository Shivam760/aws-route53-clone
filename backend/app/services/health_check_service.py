from __future__ import annotations

import math
import uuid

from fastapi import status
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.core.exceptions import AppError
from app.db.base import utc_now_iso
from app.models import AuditLog, HealthCheck, IAMUser
from app.schemas.common import PaginatedResponse
from app.schemas.health_check import HealthCheckCreate, HealthCheckOut, HealthCheckUpdate


class HealthCheckService:
    """SQLite-backed CRUD for simulated Route 53 health checks (no live probing)."""

    def list_checks(
        self,
        db: Session,
        account_id: str,
        *,
        search: str | None = None,
        protocol: str | None = None,
        page: int = 1,
        page_size: int = 25,
    ) -> PaginatedResponse[HealthCheckOut]:
        filters = [HealthCheck.account_id == account_id]
        if protocol:
            filters.append(HealthCheck.protocol == protocol)
        if search:
            pattern = f"%{search.strip()}%"
            filters.append(
                or_(
                    HealthCheck.name.ilike(pattern),
                    HealthCheck.target.ilike(pattern),
                    HealthCheck.id.ilike(pattern),
                )
            )

        total = db.scalar(select(func.count()).select_from(HealthCheck).where(*filters)) or 0
        total_pages = math.ceil(total / page_size) if total > 0 else 0
        offset = (page - 1) * page_size

        rows = db.scalars(
            select(HealthCheck)
            .where(*filters)
            .order_by(HealthCheck.created_at.desc())
            .offset(offset)
            .limit(page_size)
        ).all()

        return PaginatedResponse[HealthCheckOut](
            items=[HealthCheckOut.model_validate(r) for r in rows],
            total=total,
            page=page,
            page_size=page_size,
            total_pages=total_pages,
        )

    def create_check(
        self, db: Session, user: IAMUser, payload: HealthCheckCreate
    ) -> HealthCheckOut:
        now = utc_now_iso()
        check = HealthCheck(
            id=f"hc-{uuid.uuid4().hex[:12]}",
            account_id=user.account_id,
            name=payload.name,
            protocol=payload.protocol,
            target=payload.target,
            port=payload.port,
            resource_path=payload.resource_path if payload.protocol != "TCP" else None,
            request_interval=payload.request_interval,
            failure_threshold=payload.failure_threshold,
            status=payload.status,
            created_at=now,
            updated_at=now,
        )
        db.add(check)
        db.add(
            AuditLog(
                id=str(uuid.uuid4()),
                account_id=user.account_id,
                user_id=user.id,
                action="CREATE_HEALTH_CHECK",
                resource_type="HEALTH_CHECK",
                resource_id=check.id,
                summary=(
                    f"Created {check.protocol} health check '{check.name}' "
                    f"for {check.target}:{check.port}."
                ),
                created_at=now,
            )
        )
        db.commit()
        db.refresh(check)
        return HealthCheckOut.model_validate(check)

    def update_check(
        self, db: Session, user: IAMUser, check_id: str, payload: HealthCheckUpdate
    ) -> HealthCheckOut:
        check = db.scalar(
            select(HealthCheck).where(
                HealthCheck.id == check_id, HealthCheck.account_id == user.account_id
            )
        )
        if not check:
            raise AppError(
                status_code=status.HTTP_404_NOT_FOUND,
                code="HEALTH_CHECK_NOT_FOUND",
                message=f"Health check '{check_id}' was not found.",
            )

        if payload.name is not None:
            check.name = payload.name
        if payload.status is not None:
            check.status = payload.status
        if payload.request_interval is not None:
            check.request_interval = payload.request_interval
        if payload.failure_threshold is not None:
            check.failure_threshold = payload.failure_threshold

        now = utc_now_iso()
        check.updated_at = now
        db.add(
            AuditLog(
                id=str(uuid.uuid4()),
                account_id=user.account_id,
                user_id=user.id,
                action="UPDATE_HEALTH_CHECK",
                resource_type="HEALTH_CHECK",
                resource_id=check.id,
                summary=f"Updated health check '{check.name}' (status: {check.status}).",
                created_at=now,
            )
        )
        db.commit()
        db.refresh(check)
        return HealthCheckOut.model_validate(check)

    def delete_check(self, db: Session, user: IAMUser, check_id: str) -> None:
        check = db.scalar(
            select(HealthCheck).where(
                HealthCheck.id == check_id, HealthCheck.account_id == user.account_id
            )
        )
        if not check:
            raise AppError(
                status_code=status.HTTP_404_NOT_FOUND,
                code="HEALTH_CHECK_NOT_FOUND",
                message=f"Health check '{check_id}' was not found.",
            )

        name = check.name
        db.delete(check)
        db.add(
            AuditLog(
                id=str(uuid.uuid4()),
                account_id=user.account_id,
                user_id=user.id,
                action="DELETE_HEALTH_CHECK",
                resource_type="HEALTH_CHECK",
                resource_id=check_id,
                summary=f"Deleted health check '{name}'.",
                created_at=utc_now_iso(),
            )
        )
        db.commit()
