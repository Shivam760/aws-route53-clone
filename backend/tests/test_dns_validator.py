from __future__ import annotations

import pytest

from app.core.exceptions import AppError
from app.schemas.dns_record import RecordType
from app.services.dns_validator import normalize_fqdn, validate_record_values


@pytest.mark.parametrize(
    ("raw_name", "expected"),
    [
        ("", "example.com"),
        ("@", "example.com"),
        ("example.com", "example.com"),
        ("example.com.", "example.com"),
        ("api", "api.example.com"),
        ("v1.api", "v1.api.example.com"),
        ("_dmarc", "_dmarc.example.com"),
        ("_sip._tcp", "_sip._tcp.example.com"),
        ("*.cdn", "*.cdn.example.com"),
    ],
)
def test_normalize_fqdn_valid_cases(raw_name: str, expected: str) -> None:
    assert normalize_fqdn(raw_name, "example.com") == expected


def test_normalize_fqdn_rejects_outside_zone_and_bad_labels() -> None:
    with pytest.raises(AppError) as outside_exc:
        normalize_fqdn("api.other.org.", "example.com")
    assert outside_exc.value.code == "DNS_NAME_OUTSIDE_ZONE"

    with pytest.raises(AppError) as wildcard_exc:
        normalize_fqdn("sub.*.example.com", "example.com")
    assert wildcard_exc.value.code == "INVALID_RECORD_NAME"


@pytest.mark.parametrize(
    ("record_type", "values", "expected"),
    [
        ("A", ["192.0.2.1", "192.0.2.2"], ["192.0.2.1", "192.0.2.2"]),
        ("AAAA", ["2001:0db8:0000:0000::1"], ["2001:db8::1"]),
        ("CNAME", ["Edge.Example.COM."], ["edge.example.com"]),
        (
            "TXT",
            ['"v=spf1 ~all"', "google-site-verification=abc"],
            ['"v=spf1 ~all"', "google-site-verification=abc"],
        ),
        (
            "MX",
            ["10 mail1.example.com.", "20 mail2.example.com"],
            ["10 mail1.example.com", "20 mail2.example.com"],
        ),
        ("NS", ["ns1.example.com."], ["ns1.example.com"]),
        ("PTR", ["host1.example.com."], ["host1.example.com"]),
        ("SRV", ["10 5 5060 sip.example.com."], ["10 5 5060 sip.example.com"]),
        (
            "CAA",
            ['0 issue "letsencrypt.org"', "0 iodef mailto:sec@example.com"],
            ['0 issue "letsencrypt.org"', '0 iodef "mailto:sec@example.com"'],
        ),
    ],
)
def test_validate_record_values_valid_all_nine_types(
    record_type: RecordType, values: list[str], expected: list[str]
) -> None:
    assert validate_record_values(record_type, values) == expected


@pytest.mark.parametrize(
    ("record_type", "bad_values"),
    [
        ("A", ["999.1.1.1"]),
        ("A", ["2001:db8::1"]),
        ("AAAA", ["192.0.2.1"]),
        ("CNAME", ["a.example.com", "b.example.com"]),
        ("CNAME", ["192.0.2.1"]),
        ("TXT", ["   "]),
        ("MX", ["mail.example.com"]),
        ("MX", ["70000 mail.example.com"]),
        ("NS", ["192.0.2.5"]),
        ("PTR", ["not valid host!"]),
        ("SRV", ["10 5 99999 sip.example.com"]),
        ("CAA", ['0 badtag "letsencrypt.org"']),
        ("CAA", ['300 issue "letsencrypt.org"']),
    ],
)
def test_validate_record_values_rejects_invalid_inputs(
    record_type: RecordType, bad_values: list[str]
) -> None:
    with pytest.raises(AppError) as exc:
        validate_record_values(record_type, bad_values)
    assert exc.value.status_code == 422
