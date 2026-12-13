from __future__ import annotations

from typing import Annotated

from fastapi import APIRouter, Query

from app.api.v1.deps import CurrentUser, DbSession
from app.schemas.audit_log import AuditLogOut
from app.schemas.common import PaginatedResponse
from app.services.audit_log_service import AuditLogService

router = APIRouter(prefix="/audit-logs", tags=["Audit Logs"])
audit_log_service = AuditLogService()


@router.get("", response_model=PaginatedResponse[AuditLogOut])
def list_audit_logs(
    current_user: CurrentUser,
    db: DbSession,
    search: Annotated[str | None, Query(max_length=128)] = None,
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: Annotated[int, Query(ge=1, le=100)] = 20,
) -> PaginatedResponse[AuditLogOut]:
    return audit_log_service.list_logs(
        db,
        current_user.account_id,
        search=search,
        page=page,
        page_size=page_size,
    )
