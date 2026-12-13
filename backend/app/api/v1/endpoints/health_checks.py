from __future__ import annotations

from typing import Annotated

from fastapi import APIRouter, Query, Response, status

from app.api.v1.deps import CurrentUser, DbSession
from app.schemas.common import PaginatedResponse
from app.schemas.health_check import (
    HealthCheckCreate,
    HealthCheckOut,
    HealthCheckUpdate,
    HealthProtocol,
)
from app.services.health_check_service import HealthCheckService

router = APIRouter(prefix="/health-checks", tags=["Health Checks"])
health_check_service = HealthCheckService()


@router.get("", response_model=PaginatedResponse[HealthCheckOut])
def list_health_checks(
    current_user: CurrentUser,
    db: DbSession,
    search: Annotated[str | None, Query(max_length=128)] = None,
    protocol: Annotated[HealthProtocol | None, Query()] = None,
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: Annotated[int, Query(ge=1, le=100)] = 25,
) -> PaginatedResponse[HealthCheckOut]:
    return health_check_service.list_checks(
        db,
        current_user.account_id,
        search=search,
        protocol=protocol,
        page=page,
        page_size=page_size,
    )


@router.post("", response_model=HealthCheckOut, status_code=status.HTTP_201_CREATED)
def create_health_check(
    payload: HealthCheckCreate,
    current_user: CurrentUser,
    db: DbSession,
) -> HealthCheckOut:
    return health_check_service.create_check(db, current_user, payload)


@router.patch("/{check_id}", response_model=HealthCheckOut)
def update_health_check(
    check_id: str,
    payload: HealthCheckUpdate,
    current_user: CurrentUser,
    db: DbSession,
) -> HealthCheckOut:
    return health_check_service.update_check(db, current_user, check_id, payload)


@router.delete("/{check_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_health_check(
    check_id: str,
    current_user: CurrentUser,
    db: DbSession,
) -> Response:
    health_check_service.delete_check(db, current_user, check_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
