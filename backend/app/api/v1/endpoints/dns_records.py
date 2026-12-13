from __future__ import annotations

from typing import Annotated

from fastapi import APIRouter, Query, status

from app.api.v1.deps import CurrentUser, DbSession
from app.schemas.common import PaginatedResponse
from app.schemas.dns_record import (
    BulkDeleteRecordsRequest,
    BulkDeleteRecordsResponse,
    BulkUpdateTtlRequest,
    BulkUpdateTtlResponse,
    DnsRecordCreate,
    DnsRecordOut,
    DnsRecordUpdate,
    RecordType,
)
from app.services.dns_record_service import DnsRecordService, RecordSortField, SortOrder

router = APIRouter(prefix="/hosted-zones/{zone_id}/records", tags=["DNS Records"])
dns_record_service = DnsRecordService()


@router.get("", response_model=PaginatedResponse[DnsRecordOut])
def list_dns_records(
    zone_id: str,
    current_user: CurrentUser,
    db: DbSession,
    search: Annotated[str | None, Query(max_length=253)] = None,
    record_type: Annotated[RecordType | None, Query()] = None,
    sort_by: Annotated[RecordSortField, Query()] = "name",
    sort_order: Annotated[SortOrder, Query()] = "asc",
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: Annotated[int, Query(ge=1, le=100)] = 25,
) -> PaginatedResponse[DnsRecordOut]:
    return dns_record_service.list_records(
        db,
        current_user.account_id,
        zone_id,
        search=search,
        record_type=record_type,
        sort_by=sort_by,
        sort_order=sort_order,
        page=page,
        page_size=page_size,
    )


@router.post("", response_model=DnsRecordOut, status_code=status.HTTP_201_CREATED)
def create_dns_record(
    zone_id: str,
    payload: DnsRecordCreate,
    current_user: CurrentUser,
    db: DbSession,
) -> DnsRecordOut:
    return dns_record_service.create_record(db, current_user, zone_id, payload)


@router.get("/{record_id}", response_model=DnsRecordOut)
def get_dns_record(
    zone_id: str,
    record_id: str,
    current_user: CurrentUser,
    db: DbSession,
) -> DnsRecordOut:
    return dns_record_service.get_record(db, current_user.account_id, zone_id, record_id)


@router.patch("/{record_id}", response_model=DnsRecordOut)
def update_dns_record(
    zone_id: str,
    record_id: str,
    payload: DnsRecordUpdate,
    current_user: CurrentUser,
    db: DbSession,
) -> DnsRecordOut:
    return dns_record_service.update_record(db, current_user, zone_id, record_id, payload)


@router.delete("/{record_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_dns_record(
    zone_id: str,
    record_id: str,
    current_user: CurrentUser,
    db: DbSession,
    confirm_system_default: Annotated[bool, Query()] = False,
) -> None:
    dns_record_service.delete_record(
        db,
        current_user,
        zone_id,
        record_id,
        confirm_system_default=confirm_system_default,
    )


@router.post("/bulk-delete", response_model=BulkDeleteRecordsResponse)
def bulk_delete_dns_records(
    zone_id: str,
    payload: BulkDeleteRecordsRequest,
    current_user: CurrentUser,
    db: DbSession,
) -> BulkDeleteRecordsResponse:
    return dns_record_service.bulk_delete_records(
        db,
        current_user,
        zone_id,
        payload.record_ids,
        confirm_system_default=payload.confirm_system_default,
    )


@router.post("/bulk-ttl", response_model=BulkUpdateTtlResponse)
def bulk_update_dns_records_ttl(
    zone_id: str,
    payload: BulkUpdateTtlRequest,
    current_user: CurrentUser,
    db: DbSession,
) -> BulkUpdateTtlResponse:
    return dns_record_service.bulk_update_ttl(
        db,
        current_user,
        zone_id,
        payload.record_ids,
        payload.ttl,
    )
