from __future__ import annotations

import json
from typing import Annotated, Literal

from fastapi import APIRouter, Query, Response, status

from app.api.v1.deps import CurrentUser, DbSession
from app.schemas.common import PaginatedResponse
from app.schemas.hosted_zone import (
    BindImportRequest,
    BindImportResponse,
    HostedZoneCreate,
    HostedZoneOut,
    HostedZoneUpdate,
    ZoneType,
)
from app.services.bind_service import BindService
from app.services.hosted_zone_service import HostedZoneService, SortByField, SortOrder

router = APIRouter(prefix="/hosted-zones", tags=["Hosted Zones"])
hosted_zone_service = HostedZoneService()
bind_service = BindService()


@router.get("", response_model=PaginatedResponse[HostedZoneOut])
def list_hosted_zones(
    current_user: CurrentUser,
    db: DbSession,
    search: Annotated[str | None, Query(max_length=253)] = None,
    zone_type: Annotated[ZoneType | None, Query()] = None,
    sort_by: Annotated[SortByField, Query()] = "created_at",
    sort_order: Annotated[SortOrder, Query()] = "desc",
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: Annotated[int, Query(ge=1, le=100)] = 25,
) -> PaginatedResponse[HostedZoneOut]:
    return hosted_zone_service.list_zones(
        db,
        current_user.account_id,
        search=search,
        zone_type=zone_type,
        sort_by=sort_by,
        sort_order=sort_order,
        page=page,
        page_size=page_size,
    )


@router.post("", response_model=HostedZoneOut, status_code=status.HTTP_201_CREATED)
def create_hosted_zone(
    payload: HostedZoneCreate,
    current_user: CurrentUser,
    db: DbSession,
) -> HostedZoneOut:
    return hosted_zone_service.create_zone(db, current_user, payload)


@router.get("/{zone_id}", response_model=HostedZoneOut)
def get_hosted_zone(
    zone_id: str,
    current_user: CurrentUser,
    db: DbSession,
) -> HostedZoneOut:
    return hosted_zone_service.get_zone(db, current_user.account_id, zone_id)


@router.patch("/{zone_id}", response_model=HostedZoneOut)
def update_hosted_zone(
    zone_id: str,
    payload: HostedZoneUpdate,
    current_user: CurrentUser,
    db: DbSession,
) -> HostedZoneOut:
    return hosted_zone_service.update_zone(db, current_user, zone_id, payload)


@router.delete("/{zone_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_hosted_zone(
    zone_id: str,
    current_user: CurrentUser,
    db: DbSession,
) -> None:
    hosted_zone_service.delete_zone(db, current_user, zone_id)


@router.get("/{zone_id}/export", summary="Export Hosted Zone as JSON or BIND zone file")
def export_hosted_zone(
    zone_id: str,
    current_user: CurrentUser,
    db: DbSession,
    format: Annotated[Literal["json", "bind"], Query()] = "json",
) -> Response:
    if format == "bind":
        domain, content = bind_service.export_bind(db, current_user.account_id, zone_id)
        return Response(
            content=content,
            media_type="text/plain; charset=utf-8",
            headers={"Content-Disposition": f'attachment; filename="{domain}.zone"'},
        )

    data = bind_service.export_json(db, current_user.account_id, zone_id)
    hosted_zone_dict = data["hosted_zone"]
    domain = str(hosted_zone_dict["domain_name"]) if isinstance(hosted_zone_dict, dict) else zone_id
    return Response(
        content=json.dumps(data, indent=2),
        media_type="application/json",
        headers={"Content-Disposition": f'attachment; filename="{domain}.json"'},
    )


@router.post(
    "/{zone_id}/import-bind",
    response_model=BindImportResponse,
    summary="Validate/preview or import DNS records from BIND zone text",
)
def import_bind_records(
    zone_id: str,
    payload: BindImportRequest,
    current_user: CurrentUser,
    db: DbSession,
) -> BindImportResponse:
    return bind_service.import_bind(db, current_user, zone_id, payload)
