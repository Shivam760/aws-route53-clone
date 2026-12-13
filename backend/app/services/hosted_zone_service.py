from __future__ import annotations

import json
import math
import re
import secrets
import uuid
from typing import Literal

from fastapi import status
from sqlalchemy import asc, desc, func, or_, select
from sqlalchemy.orm import Session, joinedload

from app.core.exceptions import AppError
from app.db.base import utc_now_iso
from app.models import AuditLog, DnsRecord, DnsRecordValue, HostedZone, IAMUser, MockVPC
from app.schemas.auth import MockVpcOut
from app.schemas.common import PaginatedResponse
from app.schemas.hosted_zone import HostedZoneCreate, HostedZoneOut, HostedZoneUpdate, ZoneType

_DOMAIN_LABEL_RE = re.compile(
    r"^[a-z0-9_]([a-z0-9_-]{0,61}[a-z0-9_])?(\.[a-z0-9_]([a-z0-9_-]{0,61}[a-z0-9_])?)*$"
)
_ZONE_ID_CHARS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789"

SortByField = Literal["domain_name", "zone_type", "record_count", "created_at"]
SortOrder = Literal["asc", "desc"]


def _normalize_domain(raw: str) -> str:
    domain = raw.strip().lower().rstrip(".")
    if not domain or len(domain) > 253 or not _DOMAIN_LABEL_RE.match(domain):
        raise AppError(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            code="INVALID_DOMAIN_NAME",
            message=f"'{raw}' is not a valid DNS domain name.",
            details=[
                {
                    "field": "domain_name",
                    "reason": "Enter a valid FQDN (e.g., example.com or internal.corp).",
                }
            ],
        )
    return domain


def _generate_zone_id() -> str:
    return "Z" + "".join(secrets.choice(_ZONE_ID_CHARS) for _ in range(15))


def _generate_name_servers() -> list[str]:
    tlds = ["com", "net", "org", "co.uk"]
    return [
        f"ns-{secrets.randbelow(1900) + 100}.awsdns-{secrets.randbelow(55) + 10}.{tld}"
        for tld in tlds
    ]


def _to_hosted_zone_out(zone: HostedZone, record_count: int) -> HostedZoneOut:
    vpc_out = (
        MockVpcOut(
            id=zone.vpc.id,
            region=zone.vpc.region,
            name=zone.vpc.name,
            cidr_block=zone.vpc.cidr_block,
        )
        if zone.vpc is not None
        else None
    )
    zone_type: ZoneType = "PRIVATE" if zone.zone_type == "PRIVATE" else "PUBLIC"
    return HostedZoneOut(
        id=zone.id,
        domain_name=zone.domain_name,
        zone_type=zone_type,
        comment=zone.comment,
        vpc=vpc_out,
        name_servers=json.loads(zone.name_servers_json),
        record_count=record_count,
        created_at=zone.created_at,
        updated_at=zone.updated_at,
    )


class HostedZoneService:
    """Service layer for Route 53 Hosted Zones CRUD, search, filter, and pagination."""

    def list_zones(
        self,
        db: Session,
        account_id: str,
        *,
        search: str | None = None,
        zone_type: ZoneType | None = None,
        sort_by: SortByField = "created_at",
        sort_order: SortOrder = "desc",
        page: int = 1,
        page_size: int = 25,
    ) -> PaginatedResponse[HostedZoneOut]:
        filters = [HostedZone.account_id == account_id]
        if zone_type is not None:
            filters.append(HostedZone.zone_type == zone_type)
        if search and search.strip():
            term = f"%{search.strip()}%"
            filters.append(
                or_(
                    HostedZone.domain_name.ilike(term),
                    HostedZone.id.ilike(term),
                    HostedZone.comment.ilike(term),
                )
            )

        total = db.scalar(select(func.count(HostedZone.id)).where(*filters)) or 0

        record_count_expr = func.count(DnsRecord.id).label("record_count")
        stmt = (
            select(HostedZone, record_count_expr)
            .outerjoin(DnsRecord, DnsRecord.hosted_zone_id == HostedZone.id)
            .options(joinedload(HostedZone.vpc))
            .where(*filters)
            .group_by(HostedZone.id)
        )

        sort_column_map = {
            "domain_name": HostedZone.domain_name,
            "zone_type": HostedZone.zone_type,
            "record_count": record_count_expr,
            "created_at": HostedZone.created_at,
        }
        sort_col = sort_column_map[sort_by]
        stmt = stmt.order_by(asc(sort_col) if sort_order == "asc" else desc(sort_col))

        offset = (page - 1) * page_size
        rows = db.execute(stmt.offset(offset).limit(page_size)).all()

        items = [_to_hosted_zone_out(zone, int(count)) for zone, count in rows]
        total_pages = math.ceil(total / page_size) if total > 0 else 0
        return PaginatedResponse[HostedZoneOut](
            items=items,
            total=int(total),
            page=page,
            page_size=page_size,
            total_pages=total_pages,
        )

    def create_zone(self, db: Session, user: IAMUser, payload: HostedZoneCreate) -> HostedZoneOut:
        domain = _normalize_domain(payload.domain_name)

        existing = db.scalar(
            select(HostedZone).where(
                HostedZone.account_id == user.account_id,
                HostedZone.domain_name == domain,
                HostedZone.zone_type == payload.zone_type,
            )
        )
        if existing is not None:
            raise AppError(
                status_code=status.HTTP_409_CONFLICT,
                code="HOSTED_ZONE_ALREADY_EXISTS",
                message=f"A {payload.zone_type.lower()} hosted zone for '{domain}' already exists.",
            )

        vpc: MockVPC | None = None
        if payload.zone_type == "PRIVATE":
            if not payload.vpc_id:
                raise AppError(
                    status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                    code="VPC_REQUIRED",
                    message="A VPC must be selected for a Private hosted zone.",
                    details=[{"field": "vpc_id", "reason": "Select an associated VPC."}],
                )
            vpc = db.scalar(
                select(MockVPC).where(
                    MockVPC.id == payload.vpc_id, MockVPC.account_id == user.account_id
                )
            )
            if vpc is None:
                raise AppError(
                    status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                    code="INVALID_VPC",
                    message=f"Mock VPC '{payload.vpc_id}' was not found in this AWS account.",
                    details=[{"field": "vpc_id", "reason": "Choose a valid account VPC."}],
                )
        elif payload.vpc_id is not None:
            raise AppError(
                status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                code="VPC_NOT_ALLOWED",
                message="Public hosted zones cannot be associated with a VPC.",
                details=[{"field": "vpc_id", "reason": "Omit vpc_id for PUBLIC zones."}],
            )

        now = utc_now_iso()
        zone_id = _generate_zone_id()
        name_servers = _generate_name_servers()

        zone = HostedZone(
            id=zone_id,
            account_id=user.account_id,
            domain_name=domain,
            zone_type=payload.zone_type,
            comment=payload.comment.strip(),
            vpc_id=vpc.id if vpc else None,
            vpc_region=vpc.region if vpc else None,
            name_servers_json=json.dumps(name_servers),
            caller_reference=str(uuid.uuid4()),
            created_at=now,
            updated_at=now,
        )
        db.add(zone)

        ns_record = DnsRecord(
            id=str(uuid.uuid4()),
            hosted_zone_id=zone.id,
            name=domain,
            record_type="NS",
            ttl=172800,
            routing_policy="SIMPLE",
            routing_identifier="",
            is_system_default=1,
            created_at=now,
            updated_at=now,
        )
        db.add(ns_record)
        for idx, ns_value in enumerate(name_servers):
            db.add(
                DnsRecordValue(
                    id=str(uuid.uuid4()),
                    record_id=ns_record.id,
                    value=ns_value,
                    sort_order=idx,
                )
            )

        db.add(
            AuditLog(
                id=str(uuid.uuid4()),
                account_id=user.account_id,
                user_id=user.id,
                action="CREATE_HOSTED_ZONE",
                resource_type="HOSTED_ZONE",
                resource_id=zone.id,
                summary=f"Created {zone.zone_type} hosted zone '{zone.domain_name}'.",
                created_at=now,
            )
        )
        db.commit()
        db.refresh(zone)
        return _to_hosted_zone_out(zone, record_count=1)

    def _require_zone(self, db: Session, account_id: str, zone_id: str) -> HostedZone:
        zone = db.scalar(
            select(HostedZone).options(joinedload(HostedZone.vpc)).where(HostedZone.id == zone_id)
        )
        if zone is None:
            raise AppError(
                status_code=status.HTTP_404_NOT_FOUND,
                code="HOSTED_ZONE_NOT_FOUND",
                message=f"Hosted zone '{zone_id}' does not exist.",
            )
        if zone.account_id != account_id:
            raise AppError(
                status_code=status.HTTP_403_FORBIDDEN,
                code="ACCOUNT_ACCESS_DENIED",
                message="You do not have permission to access this hosted zone.",
            )
        return zone

    def get_zone(self, db: Session, account_id: str, zone_id: str) -> HostedZoneOut:
        zone = self._require_zone(db, account_id, zone_id)
        count = (
            db.scalar(select(func.count(DnsRecord.id)).where(DnsRecord.hosted_zone_id == zone.id))
            or 0
        )
        return _to_hosted_zone_out(zone, int(count))

    def update_zone(
        self, db: Session, user: IAMUser, zone_id: str, payload: HostedZoneUpdate
    ) -> HostedZoneOut:
        zone = self._require_zone(db, user.account_id, zone_id)

        if payload.comment is not None:
            zone.comment = payload.comment.strip()

        if "vpc_id" in payload.model_fields_set:
            if zone.zone_type == "PUBLIC":
                if payload.vpc_id is not None:
                    raise AppError(
                        status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                        code="VPC_NOT_ALLOWED",
                        message="Public hosted zones cannot be associated with a VPC.",
                    )
            else:
                if not payload.vpc_id:
                    raise AppError(
                        status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                        code="VPC_REQUIRED",
                        message="Private hosted zones must remain associated with a VPC.",
                    )
                vpc = db.scalar(
                    select(MockVPC).where(
                        MockVPC.id == payload.vpc_id, MockVPC.account_id == user.account_id
                    )
                )
                if vpc is None:
                    raise AppError(
                        status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                        code="INVALID_VPC",
                        message=f"Mock VPC '{payload.vpc_id}' was not found in this AWS account.",
                    )
                zone.vpc_id = vpc.id
                zone.vpc_region = vpc.region

        now = utc_now_iso()
        zone.updated_at = now
        db.add(
            AuditLog(
                id=str(uuid.uuid4()),
                account_id=user.account_id,
                user_id=user.id,
                action="UPDATE_HOSTED_ZONE",
                resource_type="HOSTED_ZONE",
                resource_id=zone.id,
                summary=f"Updated hosted zone '{zone.domain_name}'.",
                created_at=now,
            )
        )
        db.commit()
        db.refresh(zone)
        count = (
            db.scalar(select(func.count(DnsRecord.id)).where(DnsRecord.hosted_zone_id == zone.id))
            or 0
        )
        return _to_hosted_zone_out(zone, int(count))

    def delete_zone(self, db: Session, user: IAMUser, zone_id: str) -> None:
        zone = self._require_zone(db, user.account_id, zone_id)
        domain = zone.domain_name
        db.delete(zone)
        db.add(
            AuditLog(
                id=str(uuid.uuid4()),
                account_id=user.account_id,
                user_id=user.id,
                action="DELETE_HOSTED_ZONE",
                resource_type="HOSTED_ZONE",
                resource_id=zone_id,
                summary=f"Deleted hosted zone '{domain}'.",
                created_at=utc_now_iso(),
            )
        )
        db.commit()
