from __future__ import annotations

import ipaddress
import re

from fastapi import status

from app.core.exceptions import AppError
from app.schemas.dns_record import RecordType

_HOSTNAME_LABEL_RE = re.compile(r"^[a-z0-9_]([a-z0-9_-]{0,61}[a-z0-9_])?$")
_RECORD_PREFIX_LABEL_RE = re.compile(r"^(\*|[a-z0-9_]([a-z0-9_-]{0,61}[a-z0-9_])?)$")
_CAA_RE = re.compile(r'^(\d{1,3})\s+(issue|issuewild|iodef)\s+"([^"]+)"$')
_CAA_UNQUOTED_RE = re.compile(r"^(\d{1,3})\s+(issue|issuewild|iodef)\s+(\S+)$")


def _validation_error(code: str, message: str, field: str, reason: str) -> AppError:
    return AppError(
        status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
        code=code,
        message=message,
        details=[{"field": field, "reason": reason}],
    )


def _is_ip_literal(value: str) -> bool:
    try:
        ipaddress.ip_address(value)
        return True
    except ValueError:
        return False


def _validate_target_hostname(raw: str, field: str) -> str:
    host = raw.strip().lower().rstrip(".")
    if not host or len(host) > 253 or _is_ip_literal(host):
        raise _validation_error(
            "DNS_VALIDATION_ERROR",
            f"Invalid target hostname '{raw}'.",
            field,
            "Provide a valid DNS hostname (not an IP address).",
        )
    labels = host.split(".")
    if any(not _HOSTNAME_LABEL_RE.match(label) for label in labels):
        raise _validation_error(
            "DNS_VALIDATION_ERROR",
            f"Invalid target hostname '{raw}'.",
            field,
            "Hostname labels must contain valid DNS characters.",
        )
    return host


def normalize_fqdn(raw_name: str, zone_domain: str) -> str:
    """Normalize and validate a record name against its parent Hosted Zone domain."""
    zone = zone_domain.strip().lower().rstrip(".")
    trimmed = raw_name.strip().lower()
    has_trailing_dot = trimmed.endswith(".")
    cleaned = trimmed.rstrip(".")

    if cleaned in ("", "@"):
        return zone

    if has_trailing_dot and cleaned != zone and not cleaned.endswith(f".{zone}"):
        raise _validation_error(
            "DNS_NAME_OUTSIDE_ZONE",
            f"Record name '{raw_name}' is outside hosted zone '{zone}'.",
            "name",
            f"Record name must end with '.{zone}'.",
        )

    fqdn = cleaned if (cleaned == zone or cleaned.endswith(f".{zone}")) else f"{cleaned}.{zone}"

    if len(fqdn) > 253:
        raise _validation_error(
            "INVALID_RECORD_NAME",
            "Normalized DNS record name exceeds 253 characters.",
            "name",
            "Shorten the subdomain prefix.",
        )

    labels = fqdn.split(".")
    for idx, label in enumerate(labels):
        if idx == 0:
            if not _RECORD_PREFIX_LABEL_RE.match(label):
                raise _validation_error(
                    "INVALID_RECORD_NAME",
                    f"Invalid DNS record name '{raw_name}'.",
                    "name",
                    "Labels may use alphanumeric, '-', '_', or leading '*' wildcard.",
                )
        elif not _HOSTNAME_LABEL_RE.match(label):
            raise _validation_error(
                "INVALID_RECORD_NAME",
                f"Invalid DNS record name '{raw_name}'.",
                "name",
                "Non-leading labels cannot contain wildcards.",
            )

    return fqdn


def _parse_uint16(raw: str, label: str, field: str) -> int:
    try:
        num = int(raw)
    except ValueError as exc:
        raise _validation_error(
            "DNS_VALIDATION_ERROR",
            f"Invalid {label} '{raw}'.",
            field,
            f"{label} must be an integer between 0 and 65535.",
        ) from exc
    if not (0 <= num <= 65535):
        raise _validation_error(
            "DNS_VALIDATION_ERROR",
            f"{label} '{num}' is out of range.",
            field,
            f"{label} must be between 0 and 65535.",
        )
    return num


def validate_record_values(record_type: RecordType, raw_values: list[str]) -> list[str]:
    """Validate and normalize DNS record values according to the record type."""
    cleaned = [v.strip() for v in raw_values if v.strip()]
    if not cleaned:
        raise _validation_error(
            "DNS_VALIDATION_ERROR",
            "At least one non-empty record value is required.",
            "values",
            "Provide at least one record value.",
        )

    if record_type == "CNAME" and len(cleaned) != 1:
        raise _validation_error(
            "INVALID_CNAME_VALUE",
            "CNAME records must contain exactly one target hostname.",
            "values",
            "Provide a single canonical target hostname.",
        )

    normalized: list[str] = []
    seen: set[str] = set()

    for idx, val in enumerate(cleaned):
        field = f"values[{idx}]"
        if record_type == "A":
            try:
                norm = str(ipaddress.IPv4Address(val))
            except ValueError as exc:
                raise _validation_error(
                    "DNS_VALIDATION_ERROR",
                    f"Invalid IPv4 address '{val}' for record type A.",
                    field,
                    "Must be a valid IPv4 address (e.g., 192.0.2.1).",
                ) from exc
        elif record_type == "AAAA":
            try:
                norm = str(ipaddress.IPv6Address(val))
            except ValueError as exc:
                raise _validation_error(
                    "DNS_VALIDATION_ERROR",
                    f"Invalid IPv6 address '{val}' for record type AAAA.",
                    field,
                    "Must be a valid IPv6 address (e.g., 2001:db8::1).",
                ) from exc
        elif record_type in ("CNAME", "NS", "PTR"):
            norm = _validate_target_hostname(val, field)
        elif record_type == "TXT":
            if len(val) > 4096:
                raise _validation_error(
                    "DNS_VALIDATION_ERROR",
                    "TXT record value exceeds 4096 characters.",
                    field,
                    "Keep each TXT value within 4096 characters.",
                )
            norm = val
        elif record_type == "MX":
            parts = val.split()
            if len(parts) != 2:
                raise _validation_error(
                    "DNS_VALIDATION_ERROR",
                    f"Invalid MX value '{val}'.",
                    field,
                    "Expected format: '<priority> <mail-server>' (e.g., '10 mail.example.com').",
                )
            priority = _parse_uint16(parts[0], "MX priority", field)
            host = _validate_target_hostname(parts[1], field)
            norm = f"{priority} {host}"
        elif record_type == "SRV":
            parts = val.split()
            if len(parts) != 4:
                raise _validation_error(
                    "DNS_VALIDATION_ERROR",
                    f"Invalid SRV value '{val}'.",
                    field,
                    "Expected format: '<priority> <weight> <port> <target>'.",
                )
            priority = _parse_uint16(parts[0], "SRV priority", field)
            weight = _parse_uint16(parts[1], "SRV weight", field)
            port = _parse_uint16(parts[2], "SRV port", field)
            target = _validate_target_hostname(parts[3], field)
            norm = f"{priority} {weight} {port} {target}"
        elif record_type == "CAA":
            match = _CAA_RE.match(val) or _CAA_UNQUOTED_RE.match(val)
            if not match:
                raise _validation_error(
                    "DNS_VALIDATION_ERROR",
                    f"Invalid CAA value '{val}'.",
                    field,
                    "Expected format: '<flags> <tag> \"<value>\"' (tag: issue, issuewild, iodef).",
                )
            flags = int(match.group(1))
            if not (0 <= flags <= 255):
                raise _validation_error(
                    "DNS_VALIDATION_ERROR",
                    f"CAA flags '{flags}' out of range.",
                    field,
                    "CAA flags must be between 0 and 255.",
                )
            tag = match.group(2)
            caa_val = match.group(3).strip('"')
            norm = f'{flags} {tag} "{caa_val}"'
        else:
            raise _validation_error(
                "DNS_VALIDATION_ERROR",
                f"Unsupported record type '{record_type}'.",
                "record_type",
                "Choose one of A, AAAA, CNAME, TXT, MX, NS, PTR, SRV, CAA.",
            )

        if norm in seen:
            raise _validation_error(
                "DUPLICATE_RECORD_VALUE",
                f"Duplicate value '{norm}' in record values.",
                field,
                "Remove duplicate entries from values.",
            )
        seen.add(norm)
        normalized.append(norm)

    return normalized
