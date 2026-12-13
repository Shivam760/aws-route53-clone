from __future__ import annotations

import math
import uuid

from fastapi import status
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.core.exceptions import AppError
from app.db.base import utc_now_iso
from app.models import AuditLog, IAMUser, TrafficPolicy
from app.schemas.common import PaginatedResponse
from app.schemas.traffic_policy import (
    TrafficPolicyCreate,
    TrafficPolicyOut,
    TrafficPolicyUpdate,
)


class TrafficPolicyService:
    """SQLite-backed CRUD and versioning for simulated Route 53 traffic policies."""

    def list_policies(
        self,
        db: Session,
        account_id: str,
        *,
        search: str | None = None,
        routing_strategy: str | None = None,
        page: int = 1,
        page_size: int = 25,
    ) -> PaginatedResponse[TrafficPolicyOut]:
        filters = [TrafficPolicy.account_id == account_id]
        if routing_strategy:
            filters.append(TrafficPolicy.routing_strategy == routing_strategy)
        if search:
            pattern = f"%{search.strip()}%"
            filters.append(
                or_(
                    TrafficPolicy.name.ilike(pattern),
                    TrafficPolicy.comment.ilike(pattern),
                    TrafficPolicy.id.ilike(pattern),
                )
            )

        total = db.scalar(select(func.count()).select_from(TrafficPolicy).where(*filters)) or 0
        total_pages = math.ceil(total / page_size) if total > 0 else 0
        offset = (page - 1) * page_size

        rows = db.scalars(
            select(TrafficPolicy)
            .where(*filters)
            .order_by(TrafficPolicy.created_at.desc())
            .offset(offset)
            .limit(page_size)
        ).all()

        return PaginatedResponse[TrafficPolicyOut](
            items=[TrafficPolicyOut.model_validate(r) for r in rows],
            total=total,
            page=page,
            page_size=page_size,
            total_pages=total_pages,
        )

    def create_policy(
        self, db: Session, user: IAMUser, payload: TrafficPolicyCreate
    ) -> TrafficPolicyOut:
        now = utc_now_iso()
        policy = TrafficPolicy(
            id=f"tp-{uuid.uuid4().hex[:12]}",
            account_id=user.account_id,
            name=payload.name,
            routing_strategy=payload.routing_strategy,
            version=1,
            document_json=payload.document_json,
            comment=payload.comment,
            created_at=now,
            updated_at=now,
        )
        db.add(policy)
        db.add(
            AuditLog(
                id=str(uuid.uuid4()),
                account_id=user.account_id,
                user_id=user.id,
                action="CREATE_TRAFFIC_POLICY",
                resource_type="TRAFFIC_POLICY",
                resource_id=policy.id,
                summary=f"Created traffic policy '{policy.name}' ({policy.routing_strategy}, v1).",
                created_at=now,
            )
        )
        db.commit()
        db.refresh(policy)
        return TrafficPolicyOut.model_validate(policy)

    def update_policy(
        self, db: Session, user: IAMUser, policy_id: str, payload: TrafficPolicyUpdate
    ) -> TrafficPolicyOut:
        policy = db.scalar(
            select(TrafficPolicy).where(
                TrafficPolicy.id == policy_id, TrafficPolicy.account_id == user.account_id
            )
        )
        if not policy:
            raise AppError(
                status_code=status.HTTP_404_NOT_FOUND,
                code="TRAFFIC_POLICY_NOT_FOUND",
                message=f"Traffic policy '{policy_id}' was not found.",
            )

        if payload.name is not None:
            policy.name = payload.name
        if payload.routing_strategy is not None:
            policy.routing_strategy = payload.routing_strategy
        if payload.document_json is not None:
            policy.document_json = payload.document_json
            policy.version += 1
        if payload.comment is not None:
            policy.comment = payload.comment

        now = utc_now_iso()
        policy.updated_at = now
        db.add(
            AuditLog(
                id=str(uuid.uuid4()),
                account_id=user.account_id,
                user_id=user.id,
                action="UPDATE_TRAFFIC_POLICY",
                resource_type="TRAFFIC_POLICY",
                resource_id=policy.id,
                summary=f"Updated traffic policy '{policy.name}' to v{policy.version}.",
                created_at=now,
            )
        )
        db.commit()
        db.refresh(policy)
        return TrafficPolicyOut.model_validate(policy)

    def delete_policy(self, db: Session, user: IAMUser, policy_id: str) -> None:
        policy = db.scalar(
            select(TrafficPolicy).where(
                TrafficPolicy.id == policy_id, TrafficPolicy.account_id == user.account_id
            )
        )
        if not policy:
            raise AppError(
                status_code=status.HTTP_404_NOT_FOUND,
                code="TRAFFIC_POLICY_NOT_FOUND",
                message=f"Traffic policy '{policy_id}' was not found.",
            )

        name = policy.name
        db.delete(policy)
        db.add(
            AuditLog(
                id=str(uuid.uuid4()),
                account_id=user.account_id,
                user_id=user.id,
                action="DELETE_TRAFFIC_POLICY",
                resource_type="TRAFFIC_POLICY",
                resource_id=policy_id,
                summary=f"Deleted traffic policy '{name}'.",
                created_at=utc_now_iso(),
            )
        )
        db.commit()
