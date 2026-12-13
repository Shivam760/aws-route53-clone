from __future__ import annotations

import math
import uuid
from typing import Literal, cast

from fastapi import status
from sqlalchemy import asc, desc, exists, func, or_, select
from sqlalchemy.orm import Session, joinedload

from app.core.exceptions import AppError
from app.db.base import utc_now_iso
from app.models import AuditLog, DnsRecord, DnsRecordValue, IAMUser
from app.schemas.common import PaginatedResponse
from app.schemas.dns_record import (
    BulkDeleteRecordsResponse,
    BulkUpdateTtlResponse,
    DnsRecordCreate,
    DnsRecordOut,
    DnsRecordUpdate,
    RecordType,
    RoutingPolicy,
)
from app.services.dns_validator import normalize_fqdn, validate_record_values
from app.services.hosted_zone_service import HostedZoneService

RecordSortField = Literal["name", "record_type", "ttl", "created_at"]
SortOrder = Literal["asc", "desc"]


def _to_record_out(record: DnsRecord) -> DnsRecordOut:
    return DnsRecordOut(
        id=record.id,
        hosted_zone_id=record.hosted_zone_id,
        name=record.name,
        record_type=cast(RecordType, record.record_type),
        ttl=record.ttl,
        routing_policy=cast(RoutingPolicy, record.routing_policy),
        values=[v.value for v in sorted(record.values, key=lambda x: x.sort_order)],
        is_system_default=bool(record.is_system_default),
        created_at=record.created_at,
        updated_at=record.updated_at,
    )


class DnsRecordService:
    """Service layer for Route 53 DNS Records CRUD, validation, search, and filtering."""

    def __init__(self) -> None:
        self._zone_service = HostedZoneService()

    def list_records(
        self,
        db: Session,
        account_id: str,
        zone_id: str,
        *,
        search: str | None = None,
        record_type: RecordType | None = None,
        sort_by: RecordSortField = "name",
        sort_order: SortOrder = "asc",
        page: int = 1,
        page_size: int = 25,
    ) -> PaginatedResponse[DnsRecordOut]:
        zone = self._zone_service._require_zone(db, account_id, zone_id)

        filters = [DnsRecord.hosted_zone_id == zone.id]
        if record_type is not None:
            filters.append(DnsRecord.record_type == record_type)
        if search and search.strip():
            term = f"%{search.strip()}%"
            value_match = exists().where(
                DnsRecordValue.record_id == DnsRecord.id,
                DnsRecordValue.value.ilike(term),
            )
            filters.append(
                or_(
                    DnsRecord.name.ilike(term),
                    DnsRecord.record_type.ilike(term),
                    value_match,
                )
            )

        total = db.scalar(select(func.count(DnsRecord.id)).where(*filters)) or 0

        sort_map = {
            "name": DnsRecord.name,
            "record_type": DnsRecord.record_type,
            "ttl": DnsRecord.ttl,
            "created_at": DnsRecord.created_at,
        }
        sort_col = sort_map[sort_by]
        stmt = (
            select(DnsRecord)
            .options(joinedload(DnsRecord.values))
            .where(*filters)
            .order_by(asc(sort_col) if sort_order == "asc" else desc(sort_col))
        )

        offset = (page - 1) * page_size
        records = db.scalars(stmt.offset(offset).limit(page_size)).unique().all()

        total_pages = math.ceil(total / page_size) if total > 0 else 0
        return PaginatedResponse[DnsRecordOut](
            items=[_to_record_out(r) for r in records],
            total=int(total),
            page=page,
            page_size=page_size,
            total_pages=total_pages,
        )

    def _check_apex_cname(self, record_type: str, fqdn: str, zone_domain: str) -> None:
        if record_type == "CNAME" and fqdn == zone_domain:
            raise AppError(
                status_code=status.HTTP_409_CONFLICT,
                code="APEX_CNAME_CONFLICT",
                message=(
                    f"RRSet of type CNAME with DNS name '{fqdn}' is not permitted "
                    f"at apex in zone '{zone_domain}'."
                ),
            )

    def _require_record(self, db: Session, zone_id: str, record_id: str) -> DnsRecord:
        record = db.scalar(
            select(DnsRecord)
            .options(joinedload(DnsRecord.values))
            .where(DnsRecord.id == record_id, DnsRecord.hosted_zone_id == zone_id)
        )
        if record is None:
            raise AppError(
                status_code=status.HTTP_404_NOT_FOUND,
                code="DNS_RECORD_NOT_FOUND",
                message=f"DNS record '{record_id}' was not found in hosted zone '{zone_id}'.",
            )
        return record

    def create_record(
        self, db: Session, user: IAMUser, zone_id: str, payload: DnsRecordCreate
    ) -> DnsRecordOut:
        zone = self._zone_service._require_zone(db, user.account_id, zone_id)
        fqdn = normalize_fqdn(payload.name, zone.domain_name)
        normalized_values = validate_record_values(payload.record_type, payload.values)

        self._check_apex_cname(payload.record_type, fqdn, zone.domain_name)

        existing = db.scalar(
            select(DnsRecord).where(
                DnsRecord.hosted_zone_id == zone.id,
                DnsRecord.name == fqdn,
                DnsRecord.record_type == payload.record_type,
                DnsRecord.routing_identifier == "",
            )
        )
        if existing is not None:
            raise AppError(
                status_code=status.HTTP_409_CONFLICT,
                code="DUPLICATE_RRSET",
                message=(
                    f"Tried to create resource record set [name='{fqdn}', "
                    f"type='{payload.record_type}'] but it already exists."
                ),
            )

        now = utc_now_iso()
        record = DnsRecord(
            id=str(uuid.uuid4()),
            hosted_zone_id=zone.id,
            name=fqdn,
            record_type=payload.record_type,
            ttl=payload.ttl,
            routing_policy=payload.routing_policy,
            routing_identifier="",
            is_system_default=0,
            created_at=now,
            updated_at=now,
        )
        db.add(record)
        for idx, val in enumerate(normalized_values):
            db.add(
                DnsRecordValue(
                    id=str(uuid.uuid4()),
                    record_id=record.id,
                    value=val,
                    sort_order=idx,
                )
            )

        zone.updated_at = now
        db.add(
            AuditLog(
                id=str(uuid.uuid4()),
                account_id=user.account_id,
                user_id=user.id,
                action="CREATE_RECORD",
                resource_type="DNS_RECORD",
                resource_id=record.id,
                summary=f"Created {record.record_type} record '{record.name}' in {zone.id}.",
                created_at=now,
            )
        )
        db.commit()
        return _to_record_out(self._require_record(db, zone.id, record.id))

    def get_record(
        self, db: Session, account_id: str, zone_id: str, record_id: str
    ) -> DnsRecordOut:
        zone = self._zone_service._require_zone(db, account_id, zone_id)
        record = self._require_record(db, zone.id, record_id)
        return _to_record_out(record)

    def update_record(
        self,
        db: Session,
        user: IAMUser,
        zone_id: str,
        record_id: str,
        payload: DnsRecordUpdate,
    ) -> DnsRecordOut:
        zone = self._zone_service._require_zone(db, user.account_id, zone_id)
        record = self._require_record(db, zone.id, record_id)

        if payload.name is not None:
            new_fqdn = normalize_fqdn(payload.name, zone.domain_name)
            self._check_apex_cname(record.record_type, new_fqdn, zone.domain_name)
            if new_fqdn != record.name:
                dup = db.scalar(
                    select(DnsRecord).where(
                        DnsRecord.hosted_zone_id == zone.id,
                        DnsRecord.name == new_fqdn,
                        DnsRecord.record_type == record.record_type,
                        DnsRecord.routing_identifier == record.routing_identifier,
                        DnsRecord.id != record.id,
                    )
                )
                if dup is not None:
                    raise AppError(
                        status_code=status.HTTP_409_CONFLICT,
                        code="DUPLICATE_RRSET",
                        message=(
                            f"Record set [name='{new_fqdn}', type='{record.record_type}'] "
                            "already exists."
                        ),
                    )
                record.name = new_fqdn

        if payload.ttl is not None:
            record.ttl = payload.ttl

        if payload.values is not None:
            normalized_values = validate_record_values(
                cast(RecordType, record.record_type), payload.values
            )
            record.values.clear()
            db.flush()
            for idx, val in enumerate(normalized_values):
                record.values.append(
                    DnsRecordValue(
                        id=str(uuid.uuid4()),
                        record_id=record.id,
                        value=val,
                        sort_order=idx,
                    )
                )

        now = utc_now_iso()
        record.updated_at = now
        zone.updated_at = now
        db.add(
            AuditLog(
                id=str(uuid.uuid4()),
                account_id=user.account_id,
                user_id=user.id,
                action="UPDATE_RECORD",
                resource_type="DNS_RECORD",
                resource_id=record.id,
                summary=f"Updated {record.record_type} record '{record.name}' in {zone.id}.",
                created_at=now,
            )
        )
        db.commit()
        return _to_record_out(self._require_record(db, zone.id, record.id))

    def delete_record(
        self,
        db: Session,
        user: IAMUser,
        zone_id: str,
        record_id: str,
        *,
        confirm_system_default: bool = False,
    ) -> None:
        zone = self._zone_service._require_zone(db, user.account_id, zone_id)
        record = self._require_record(db, zone.id, record_id)

        if record.is_system_default == 1 and not confirm_system_default:
            raise AppError(
                status_code=status.HTTP_400_BAD_REQUEST,
                code="SYSTEM_RECORD_PROTECTED",
                message=(
                    "Default apex NS record is protected. "
                    "Pass confirm_system_default=true to delete it."
                ),
            )

        rec_name = record.name
        rec_type = record.record_type
        now = utc_now_iso()
        db.delete(record)
        zone.updated_at = now
        db.add(
            AuditLog(
                id=str(uuid.uuid4()),
                account_id=user.account_id,
                user_id=user.id,
                action="DELETE_RECORD",
                resource_type="DNS_RECORD",
                resource_id=record_id,
                summary=f"Deleted {rec_type} record '{rec_name}' in {zone.id}.",
                created_at=now,
            )
        )
        db.commit()

    def bulk_delete_records(
        self,
        db: Session,
        user: IAMUser,
        zone_id: str,
        record_ids: list[str],
        *,
        confirm_system_default: bool = False,
    ) -> BulkDeleteRecordsResponse:
        zone = self._zone_service._require_zone(db, user.account_id, zone_id)
        unique_ids = list(dict.fromkeys(record_ids))
        records = list(
            db.scalars(
                select(DnsRecord).where(
                    DnsRecord.hosted_zone_id == zone.id,
                    DnsRecord.id.in_(unique_ids),
                )
            ).all()
        )
        if len(records) != len(unique_ids):
            found = {r.id for r in records}
            missing = [rid for rid in unique_ids if rid not in found]
            raise AppError(
                status_code=status.HTTP_404_NOT_FOUND,
                code="DNS_RECORD_NOT_FOUND",
                message=(
                    f"One or more records were not found in zone '{zone.id}': {', '.join(missing)}"
                ),
            )

        if any(r.is_system_default == 1 for r in records) and not confirm_system_default:
            raise AppError(
                status_code=status.HTTP_400_BAD_REQUEST,
                code="SYSTEM_RECORD_PROTECTED",
                message=(
                    "Selection includes a protected system default apex NS record. "
                    "Confirm system default deletion to proceed."
                ),
            )

        now = utc_now_iso()
        for rec in records:
            db.delete(rec)
        zone.updated_at = now
        db.add(
            AuditLog(
                id=str(uuid.uuid4()),
                account_id=user.account_id,
                user_id=user.id,
                action="BULK_DELETE_RECORDS",
                resource_type="HOSTED_ZONE",
                resource_id=zone.id,
                summary=f"Bulk deleted {len(records)} DNS record(s) in {zone.id}.",
                created_at=now,
            )
        )
        db.commit()
        return BulkDeleteRecordsResponse(deleted_count=len(records), deleted_ids=unique_ids)

    def bulk_update_ttl(
        self,
        db: Session,
        user: IAMUser,
        zone_id: str,
        record_ids: list[str],
        ttl: int,
    ) -> BulkUpdateTtlResponse:
        zone = self._zone_service._require_zone(db, user.account_id, zone_id)
        unique_ids = list(dict.fromkeys(record_ids))
        records = list(
            db.scalars(
                select(DnsRecord).where(
                    DnsRecord.hosted_zone_id == zone.id,
                    DnsRecord.id.in_(unique_ids),
                )
            ).all()
        )
        if len(records) != len(unique_ids):
            found = {r.id for r in records}
            missing = [rid for rid in unique_ids if rid not in found]
            raise AppError(
                status_code=status.HTTP_404_NOT_FOUND,
                code="DNS_RECORD_NOT_FOUND",
                message=(
                    f"One or more records were not found in zone '{zone.id}': {', '.join(missing)}"
                ),
            )

        now = utc_now_iso()
        for rec in records:
            rec.ttl = ttl
            rec.updated_at = now
        zone.updated_at = now
        db.add(
            AuditLog(
                id=str(uuid.uuid4()),
                account_id=user.account_id,
                user_id=user.id,
                action="BULK_UPDATE_TTL",
                resource_type="HOSTED_ZONE",
                resource_id=zone.id,
                summary=f"Bulk updated TTL to {ttl}s for {len(records)} record(s) in {zone.id}.",
                created_at=now,
            )
        )
        db.commit()
        return BulkUpdateTtlResponse(updated_count=len(records), updated_ids=unique_ids)
