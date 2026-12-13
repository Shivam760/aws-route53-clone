from __future__ import annotations

import json
import uuid

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import AwsAccount, DnsRecord, DnsRecordValue, HostedZone


def _create_zone(auth_client: TestClient, domain: str = "records-test.io") -> str:
    res = auth_client.post(
        "/api/v1/hosted-zones",
        json={"domain_name": domain, "zone_type": "PUBLIC", "comment": "Test zone"},
    )
    assert res.status_code == 201
    return str(res.json()["id"])


@pytest.mark.parametrize(
    ("name", "record_type", "ttl", "values", "expected_fqdn"),
    [
        ("web", "A", 300, ["192.0.2.10", "192.0.2.11"], "web.records-test.io"),
        ("ipv6", "AAAA", 300, ["2001:db8::10"], "ipv6.records-test.io"),
        ("cdn", "CNAME", 600, ["edge.provider.net"], "cdn.records-test.io"),
        ("_dmarc", "TXT", 300, ['"v=DMARC1; p=reject;"'], "_dmarc.records-test.io"),
        (
            "",
            "MX",
            3600,
            ["10 mail1.records-test.io", "20 mail2.records-test.io"],
            "records-test.io",
        ),
        ("sub", "NS", 86400, ["ns1.subprovider.net", "ns2.subprovider.net"], "sub.records-test.io"),
        ("15", "PTR", 300, ["web.records-test.io"], "15.records-test.io"),
        ("_sip._tcp", "SRV", 300, ["10 5 5060 sip.records-test.io"], "_sip._tcp.records-test.io"),
        ("", "CAA", 3600, ['0 issue "letsencrypt.org"'], "records-test.io"),
    ],
)
def test_crud_all_nine_record_types(
    auth_client: TestClient,
    name: str,
    record_type: str,
    ttl: int,
    values: list[str],
    expected_fqdn: str,
) -> None:
    zone_id = _create_zone(auth_client)

    create_res = auth_client.post(
        f"/api/v1/hosted-zones/{zone_id}/records",
        json={"name": name, "record_type": record_type, "ttl": ttl, "values": values},
    )
    assert create_res.status_code == 201
    rec = create_res.json()
    assert rec["name"] == expected_fqdn
    assert rec["record_type"] == record_type
    assert rec["ttl"] == ttl
    assert rec["values"] == values

    get_res = auth_client.get(f"/api/v1/hosted-zones/{zone_id}/records/{rec['id']}")
    assert get_res.status_code == 200
    assert get_res.json()["id"] == rec["id"]

    patch_res = auth_client.patch(
        f"/api/v1/hosted-zones/{zone_id}/records/{rec['id']}",
        json={"ttl": 120},
    )
    assert patch_res.status_code == 200
    assert patch_res.json()["ttl"] == 120

    del_res = auth_client.delete(f"/api/v1/hosted-zones/{zone_id}/records/{rec['id']}")
    assert del_res.status_code == 204

    after_del = auth_client.get(f"/api/v1/hosted-zones/{zone_id}/records/{rec['id']}")
    assert after_del.status_code == 404


def test_list_records_search_filter_sort_and_paginate(auth_client: TestClient) -> None:
    zone_id = _create_zone(auth_client, "search-test.io")
    auth_client.post(
        f"/api/v1/hosted-zones/{zone_id}/records",
        json={"name": "api", "record_type": "A", "ttl": 300, "values": ["198.51.100.42"]},
    )
    auth_client.post(
        f"/api/v1/hosted-zones/{zone_id}/records",
        json={"name": "blog", "record_type": "CNAME", "ttl": 300, "values": ["ghost.io"]},
    )

    # Search by record value substring
    val_search = auth_client.get(
        f"/api/v1/hosted-zones/{zone_id}/records", params={"search": "198.51.100"}
    )
    assert val_search.status_code == 200
    assert val_search.json()["total"] == 1
    assert val_search.json()["items"][0]["name"] == "api.search-test.io"

    # Filter by record type
    type_filter = auth_client.get(
        f"/api/v1/hosted-zones/{zone_id}/records", params={"record_type": "CNAME"}
    )
    assert type_filter.status_code == 200
    assert type_filter.json()["total"] == 1
    assert type_filter.json()["items"][0]["record_type"] == "CNAME"

    # Pagination
    paged = auth_client.get(
        f"/api/v1/hosted-zones/{zone_id}/records",
        params={"page": 1, "page_size": 2, "sort_by": "name", "sort_order": "asc"},
    )
    assert paged.status_code == 200
    assert paged.json()["total"] == 3
    assert len(paged.json()["items"]) == 2
    assert paged.json()["total_pages"] == 2


def test_duplicate_rrset_and_apex_cname_conflicts(auth_client: TestClient) -> None:
    zone_id = _create_zone(auth_client, "conflicts.io")

    # Apex CNAME forbidden
    apex_cname = auth_client.post(
        f"/api/v1/hosted-zones/{zone_id}/records",
        json={"name": "@", "record_type": "CNAME", "ttl": 300, "values": ["target.other.io"]},
    )
    assert apex_cname.status_code == 409
    assert apex_cname.json()["error"]["code"] == "APEX_CNAME_CONFLICT"

    # Duplicate RRSet forbidden
    first = auth_client.post(
        f"/api/v1/hosted-zones/{zone_id}/records",
        json={"name": "app", "record_type": "A", "ttl": 300, "values": ["192.0.2.5"]},
    )
    assert first.status_code == 201

    dup = auth_client.post(
        f"/api/v1/hosted-zones/{zone_id}/records",
        json={"name": "app", "record_type": "A", "ttl": 60, "values": ["192.0.2.6"]},
    )
    assert dup.status_code == 409
    assert dup.json()["error"]["code"] == "DUPLICATE_RRSET"


def test_system_default_ns_protection_and_zone_cascade_delete(
    auth_client: TestClient, db_session: Session
) -> None:
    zone_id = _create_zone(auth_client, "cascade-check.io")
    auth_client.post(
        f"/api/v1/hosted-zones/{zone_id}/records",
        json={"name": "api", "record_type": "A", "ttl": 300, "values": ["192.0.2.99"]},
    )

    list_res = auth_client.get(
        f"/api/v1/hosted-zones/{zone_id}/records", params={"record_type": "NS"}
    )
    ns_id = list_res.json()["items"][0]["id"]

    # Protected without confirmation flag
    blocked = auth_client.delete(f"/api/v1/hosted-zones/{zone_id}/records/{ns_id}")
    assert blocked.status_code == 400
    assert blocked.json()["error"]["code"] == "SYSTEM_RECORD_PROTECTED"

    # Deleting the hosted zone cascades all records & values
    del_zone = auth_client.delete(f"/api/v1/hosted-zones/{zone_id}")
    assert del_zone.status_code == 204

    remaining_records = db_session.scalars(
        select(DnsRecord).where(DnsRecord.hosted_zone_id == zone_id)
    ).all()
    assert remaining_records == []

    remaining_values = db_session.scalars(
        select(DnsRecordValue).where(DnsRecordValue.value == "192.0.2.99")
    ).all()
    assert remaining_values == []


def test_record_not_found_and_cross_account_ownership_checks(
    auth_client: TestClient, db_session: Session
) -> None:
    zone_id = _create_zone(auth_client, "owned-zone.io")
    missing_rec = auth_client.get(f"/api/v1/hosted-zones/{zone_id}/records/nonexistent-id")
    assert missing_rec.status_code == 404
    assert missing_rec.json()["error"]["code"] == "DNS_RECORD_NOT_FOUND"

    other_acc = AwsAccount(
        id="888877776666",
        account_alias="other-team",
        organization_id="o-otherteam",
        billing_plan="Basic",
        created_at="2026-12-01T00:00:00Z",
    )
    db_session.add(other_acc)
    other_zone = HostedZone(
        id="Z888OTHERZONE999",
        account_id=other_acc.id,
        domain_name="other-team.io",
        zone_type="PUBLIC",
        comment="",
        name_servers_json=json.dumps(["ns-1.awsdns-01.com"]),
        caller_reference=str(uuid.uuid4()),
        created_at="2026-12-01T00:00:00Z",
        updated_at="2026-12-01T00:00:00Z",
    )
    db_session.add(other_zone)
    db_session.commit()

    forbidden = auth_client.get(f"/api/v1/hosted-zones/{other_zone.id}/records")
    assert forbidden.status_code == 403
    assert forbidden.json()["error"]["code"] == "ACCOUNT_ACCESS_DENIED"
