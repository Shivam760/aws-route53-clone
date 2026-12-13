from __future__ import annotations

import json
import re
import uuid
from collections import OrderedDict
from typing import Literal, cast

from fastapi import status
from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.core.exceptions import AppError
from app.db.base import utc_now_iso
from app.models import AuditLog, DnsRecord, DnsRecordValue, HostedZone, IAMUser
from app.models.dns_record import SUPPORTED_RECORD_TYPES
from app.schemas.dns_record import RecordType
from app.schemas.hosted_zone import (
    BindImportErrorItem,
    BindImportPreviewItem,
    BindImportRequest,
    BindImportResponse,
)
from app.services.dns_validator import normalize_fqdn, validate_record_values
from app.services.hosted_zone_service import HostedZoneService

_TTL_MULTIPLIERS = {"s": 1, "m": 60, "h": 3600, "d": 86400, "w": 604800}
_TTL_TOKEN_RE = re.compile(r"^(\d+)([smhdwSMHDW]?)$")


def _strip_bind_comment(line: str) -> str:
    """Strip unquoted ';' BIND comments while preserving ';' inside quoted strings."""
    in_quotes = False
    escaped = False
    for idx, ch in enumerate(line):
        if escaped:
            escaped = False
            continue
        if ch == "\\":
            escaped = True
            continue
        if ch == '"':
            in_quotes = not in_quotes
        elif ch == ";" and not in_quotes:
            return line[:idx].rstrip()
    return line.rstrip()


def _parse_bind_ttl(token: str) -> int | None:
    match = _TTL_TOKEN_RE.match(token)
    if not match:
        return None
    val = int(match.group(1))
    unit = match.group(2).lower()
    multiplier = _TTL_MULTIPLIERS.get(unit, 1)
    total = val * multiplier
    return total if 0 <= total <= 2147483647 else None


def _relative_bind_name(fqdn: str, zone_domain: str) -> str:
    if fqdn == zone_domain:
        return "@"
    suffix = f".{zone_domain}"
    if fqdn.endswith(suffix):
        return fqdn[: -len(suffix)]
    return f"{fqdn}."


def _format_rdata_for_bind(record_type: str, value: str, zone_domain: str) -> str:
    if record_type in ("CNAME", "NS", "PTR"):
        return f"{value}."
    if record_type == "MX":
        parts = value.split(maxsplit=1)
        if len(parts) == 2:
            return f"{parts[0]} {parts[1]}."
    if record_type == "SRV":
        parts = value.split(maxsplit=3)
        if len(parts) == 4:
            return f"{parts[0]} {parts[1]} {parts[2]} {parts[3]}."
    if record_type == "TXT" and not (value.startswith('"') and value.endswith('"')):
        escaped = value.replace('"', '\\"')
        return f'"{escaped}"'
    _ = zone_domain
    return value


class BindService:
    """Service layer for exporting Hosted Zones (JSON/BIND) and importing BIND records."""

    def __init__(self) -> None:
        self._zone_service = HostedZoneService()

    def _load_zone_with_records(
        self, db: Session, account_id: str, zone_id: str
    ) -> tuple[HostedZone, list[DnsRecord]]:
        zone = self._zone_service._require_zone(db, account_id, zone_id)
        records = (
            db.scalars(
                select(DnsRecord)
                .options(joinedload(DnsRecord.values))
                .where(DnsRecord.hosted_zone_id == zone.id)
                .order_by(DnsRecord.name.asc(), DnsRecord.record_type.asc())
            )
            .unique()
            .all()
        )
        return zone, list(records)

    def export_json(self, db: Session, account_id: str, zone_id: str) -> dict[str, object]:
        zone, records = self._load_zone_with_records(db, account_id, zone_id)
        return {
            "exported_at": utc_now_iso(),
            "hosted_zone": {
                "id": zone.id,
                "domain_name": zone.domain_name,
                "zone_type": zone.zone_type,
                "comment": zone.comment,
                "vpc": (
                    {
                        "id": zone.vpc.id,
                        "region": zone.vpc.region,
                        "name": zone.vpc.name,
                        "cidr_block": zone.vpc.cidr_block,
                    }
                    if zone.vpc is not None
                    else None
                ),
                "name_servers": json.loads(zone.name_servers_json),
                "created_at": zone.created_at,
                "updated_at": zone.updated_at,
            },
            "records": [
                {
                    "id": rec.id,
                    "name": rec.name,
                    "record_type": rec.record_type,
                    "ttl": rec.ttl,
                    "routing_policy": rec.routing_policy,
                    "values": [v.value for v in sorted(rec.values, key=lambda x: x.sort_order)],
                    "is_system_default": bool(rec.is_system_default),
                }
                for rec in records
            ],
        }

    def export_bind(self, db: Session, account_id: str, zone_id: str) -> tuple[str, str]:
        zone, records = self._load_zone_with_records(db, account_id, zone_id)
        lines: list[str] = [
            "; Exported from AWS Route 53 Clone",
            f"; Hosted Zone ID: {zone.id}",
            f"; Exported At: {utc_now_iso()}",
            f"$ORIGIN {zone.domain_name}.",
            "$TTL 300",
            "",
        ]
        for rec in records:
            owner = _relative_bind_name(rec.name, zone.domain_name)
            for val in sorted(rec.values, key=lambda x: x.sort_order):
                rdata = _format_rdata_for_bind(rec.record_type, val.value, zone.domain_name)
                lines.append(f"{owner:<28} {rec.ttl:<8} IN  {rec.record_type:<6} {rdata}")
        return zone.domain_name, "\n".join(lines) + "\n"

    def import_bind(
        self,
        db: Session,
        user: IAMUser,
        zone_id: str,
        payload: BindImportRequest,
    ) -> BindImportResponse:
        zone, existing_records = self._load_zone_with_records(db, user.account_id, zone_id)

        existing_map: dict[tuple[str, str], DnsRecord] = {
            (r.name, r.record_type): r for r in existing_records
        }

        default_ttl = 300
        current_origin = zone.domain_name
        last_owner: str | None = None
        grouped: OrderedDict[tuple[str, str], dict[str, object]] = OrderedDict()
        errors: list[BindImportErrorItem] = []

        for line_num, raw_line in enumerate(payload.bind_content.splitlines(), start=1):
            stripped_comment = _strip_bind_comment(raw_line)
            if not stripped_comment.strip():
                continue

            leading_ws = stripped_comment[0].isspace()
            stripped = stripped_comment.strip()

            if stripped.startswith("$ORIGIN"):
                parts = stripped.split()
                if len(parts) != 2:
                    errors.append(
                        BindImportErrorItem(
                            line_number=line_num,
                            raw_line=raw_line,
                            message="Invalid $ORIGIN directive.",
                        )
                    )
                    continue
                candidate_origin = parts[1].strip().lower().rstrip(".")
                if candidate_origin != zone.domain_name and not candidate_origin.endswith(
                    f".{zone.domain_name}"
                ):
                    errors.append(
                        BindImportErrorItem(
                            line_number=line_num,
                            raw_line=raw_line,
                            message=(
                                f"$ORIGIN '{parts[1]}' does not belong to hosted zone "
                                f"'{zone.domain_name}'."
                            ),
                        )
                    )
                    continue
                current_origin = candidate_origin
                continue

            if stripped.startswith("$TTL"):
                parts = stripped.split()
                parsed_ttl = _parse_bind_ttl(parts[1]) if len(parts) == 2 else None
                if parsed_ttl is None:
                    errors.append(
                        BindImportErrorItem(
                            line_number=line_num,
                            raw_line=raw_line,
                            message="Invalid $TTL directive.",
                        )
                    )
                    continue
                default_ttl = parsed_ttl
                continue

            tokens = stripped.split(maxsplit=5)
            if not tokens:
                continue

            idx = 0
            if leading_ws:
                if last_owner is None:
                    errors.append(
                        BindImportErrorItem(
                            line_number=line_num,
                            raw_line=raw_line,
                            message=(
                                "Record line starts with whitespace without a prior owner name."
                            ),
                        )
                    )
                    continue
                owner_token = last_owner
            else:
                owner_token = tokens[0]
                idx = 1

            # Split remaining tail cleanly so RDATA keeps spacing intact
            remaining_parts = stripped.split()[idx:]
            if not remaining_parts:
                errors.append(
                    BindImportErrorItem(
                        line_number=line_num,
                        raw_line=raw_line,
                        message="Incomplete BIND record line.",
                    )
                )
                continue

            pos = 0
            ttl = default_ttl
            if pos < len(remaining_parts):
                maybe_ttl = _parse_bind_ttl(remaining_parts[pos])
                if maybe_ttl is not None:
                    ttl = maybe_ttl
                    pos += 1

            if pos < len(remaining_parts) and remaining_parts[pos].upper() in ("IN", "CH", "HS"):
                if remaining_parts[pos].upper() != "IN":
                    errors.append(
                        BindImportErrorItem(
                            line_number=line_num,
                            raw_line=raw_line,
                            message=(
                                f"Unsupported DNS class '{remaining_parts[pos]}'. "
                                "Only IN is supported."
                            ),
                        )
                    )
                    continue
                pos += 1

            if pos < len(remaining_parts):
                maybe_ttl2 = _parse_bind_ttl(remaining_parts[pos])
                if maybe_ttl2 is not None:
                    ttl = maybe_ttl2
                    pos += 1

            if pos >= len(remaining_parts):
                errors.append(
                    BindImportErrorItem(
                        line_number=line_num,
                        raw_line=raw_line,
                        message="Missing DNS record type.",
                    )
                )
                continue

            rtype_upper = remaining_parts[pos].upper()
            pos += 1
            if rtype_upper == "SOA":
                errors.append(
                    BindImportErrorItem(
                        line_number=line_num,
                        raw_line=raw_line,
                        message=(
                            "SOA records are managed automatically and cannot be imported; "
                            "supported types: A, AAAA, CNAME, TXT, MX, NS, PTR, SRV, CAA."
                        ),
                    )
                )
                continue

            if rtype_upper not in SUPPORTED_RECORD_TYPES:
                errors.append(
                    BindImportErrorItem(
                        line_number=line_num,
                        raw_line=raw_line,
                        message=f"Unsupported record type '{rtype_upper}'.",
                    )
                )
                continue

            if pos >= len(remaining_parts):
                errors.append(
                    BindImportErrorItem(
                        line_number=line_num,
                        raw_line=raw_line,
                        message=f"Missing RDATA value for {rtype_upper} record.",
                    )
                )
                continue

            rdata = " ".join(remaining_parts[pos:])
            if owner_token == "@":
                raw_owner = current_origin
            elif owner_token.endswith("."):
                raw_owner = owner_token
            elif current_origin != zone.domain_name:
                raw_owner = f"{owner_token}.{current_origin}"
            else:
                raw_owner = owner_token

            try:
                fqdn = normalize_fqdn(raw_owner, zone.domain_name)
                if rtype_upper == "CNAME" and fqdn == zone.domain_name:
                    raise AppError(
                        status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                        code="APEX_CNAME_CONFLICT",
                        message=f"CNAME is not permitted at zone apex '{zone.domain_name}'.",
                    )
                validated = validate_record_values(cast(RecordType, rtype_upper), [rdata])
            except AppError as exc:
                errors.append(
                    BindImportErrorItem(
                        line_number=line_num,
                        raw_line=raw_line,
                        message=exc.message,
                    )
                )
                continue

            last_owner = owner_token
            key = (fqdn, rtype_upper)
            if key not in grouped:
                grouped[key] = {"ttl": ttl, "values": list(validated)}
            else:
                existing_vals = cast(list[str], grouped[key]["values"])
                for val in validated:
                    if val not in existing_vals:
                        existing_vals.append(val)

        # Re-validate grouped multi-value rules (e.g., reject multiple CNAME lines for same owner)
        preview_items: list[BindImportPreviewItem] = []
        created_count = 0
        updated_count = 0
        skipped_count = 0

        for (fqdn, rtype_upper), entry in grouped.items():
            vals = cast(list[str], entry["values"])
            ttl = int(cast(int, entry["ttl"]))
            try:
                validated_group = validate_record_values(cast(RecordType, rtype_upper), vals)
            except AppError as exc:
                errors.append(
                    BindImportErrorItem(
                        line_number=0,
                        raw_line=f"{fqdn} {rtype_upper}",
                        message=exc.message,
                    )
                )
                continue

            exists = (fqdn, rtype_upper) in existing_map
            action: Literal["create", "update", "skip"]
            if exists:
                if payload.conflict_strategy == "overwrite":
                    action = "update"
                    updated_count += 1
                else:
                    action = "skip"
                    skipped_count += 1
            else:
                action = "create"
                created_count += 1

            preview_items.append(
                BindImportPreviewItem(
                    name=fqdn,
                    record_type=rtype_upper,
                    ttl=ttl,
                    values=validated_group,
                    action=action,
                )
            )

        can_import = len(errors) == 0 and (created_count + updated_count) > 0

        if payload.dry_run:
            return BindImportResponse(
                dry_run=True,
                can_import=can_import,
                created_count=created_count,
                updated_count=updated_count,
                skipped_count=skipped_count,
                preview_items=preview_items,
                errors=errors,
            )

        if errors:
            raise AppError(
                status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                code="BIND_IMPORT_VALIDATION_ERROR",
                message=(
                    f"BIND import contains {len(errors)} validation error(s). "
                    "Fix them before importing."
                ),
                details=[
                    {"field": f"line {err.line_number}", "reason": err.message}
                    for err in errors[:10]
                ],
            )

        now = utc_now_iso()
        for item in preview_items:
            if item.action == "skip":
                continue
            if item.action == "update":
                rec = existing_map[(item.name, item.record_type)]
                rec.ttl = item.ttl
                rec.updated_at = now
                rec.values.clear()
                db.flush()
                for idx, val in enumerate(item.values):
                    rec.values.append(
                        DnsRecordValue(
                            id=str(uuid.uuid4()),
                            record_id=rec.id,
                            value=val,
                            sort_order=idx,
                        )
                    )
            else:
                rec = DnsRecord(
                    id=str(uuid.uuid4()),
                    hosted_zone_id=zone.id,
                    name=item.name,
                    record_type=item.record_type,
                    ttl=item.ttl,
                    routing_policy="SIMPLE",
                    routing_identifier="",
                    is_system_default=0,
                    created_at=now,
                    updated_at=now,
                )
                db.add(rec)
                for idx, val in enumerate(item.values):
                    db.add(
                        DnsRecordValue(
                            id=str(uuid.uuid4()),
                            record_id=rec.id,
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
                action="IMPORT_BIND",
                resource_type="HOSTED_ZONE",
                resource_id=zone.id,
                summary=(
                    f"Imported BIND records into '{zone.domain_name}': "
                    f"{created_count} created, {updated_count} updated, {skipped_count} skipped."
                ),
                created_at=now,
            )
        )
        db.commit()

        return BindImportResponse(
            dry_run=False,
            can_import=True,
            created_count=created_count,
            updated_count=updated_count,
            skipped_count=skipped_count,
            preview_items=preview_items,
            errors=[],
        )
