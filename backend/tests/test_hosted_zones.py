from __future__ import annotations

import json
import uuid

from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import AwsAccount, DnsRecord, HostedZone


def test_list_hosted_zones_returns_seeded_zones_with_live_counts(
    auth_client: TestClient,
) -> None:
    res = auth_client.get("/api/v1/hosted-zones")
    assert res.status_code == 200
    body = res.json()
    assert body["total"] == 2
    acme = next(z for z in body["items"] if z["domain_name"] == "acme-cloud.io")
    assert acme["record_count"] == 8
    assert acme["zone_type"] == "PUBLIC"


def test_create_public_and_private_hosted_zones_and_filter_search_paginate(
    auth_client: TestClient, db_session: Session
) -> None:
    create_pub = auth_client.post(
        "/api/v1/hosted-zones",
        json={
            "domain_name": "Payments.Example.ORG.",
            "zone_type": "PUBLIC",
            "comment": "Public payments domain",
        },
    )
    assert create_pub.status_code == 201
    pub_zone = create_pub.json()
    assert pub_zone["id"].startswith("Z")
    assert pub_zone["domain_name"] == "payments.example.org"
    assert pub_zone["record_count"] == 1
    assert len(pub_zone["name_servers"]) == 4

    # Verify auto-provisioned apex NS record in SQLite
    ns_rec = db_session.scalar(
        select(DnsRecord).where(
            DnsRecord.hosted_zone_id == pub_zone["id"],
            DnsRecord.record_type == "NS",
        )
    )
    assert ns_rec is not None
    assert ns_rec.is_system_default == 1

    # Create Private zone associated with seeded VPC
    create_priv = auth_client.post(
        "/api/v1/hosted-zones",
        json={
            "domain_name": "internal.services.local",
            "zone_type": "PRIVATE",
            "comment": "Internal VPC DNS",
            "vpc_id": "vpc-0a1b2c3d4e5f67890",
        },
    )
    assert create_priv.status_code == 201
    assert create_priv.json()["vpc"]["id"] == "vpc-0a1b2c3d4e5f67890"

    # Filter by PRIVATE
    priv_list = auth_client.get("/api/v1/hosted-zones", params={"zone_type": "PRIVATE"})
    assert priv_list.status_code == 200
    assert priv_list.json()["total"] == 1
    assert priv_list.json()["items"][0]["domain_name"] == "internal.services.local"

    # Search by substring
    search_res = auth_client.get("/api/v1/hosted-zones", params={"search": "payments"})
    assert search_res.status_code == 200
    assert search_res.json()["total"] == 1

    # Pagination
    page_res = auth_client.get(
        "/api/v1/hosted-zones",
        params={"page": 1, "page_size": 10, "sort_by": "domain_name", "sort_order": "asc"},
    )
    assert page_res.status_code == 200
    assert page_res.json()["total"] == 4


def test_hosted_zone_validation_and_duplicate_conflict(auth_client: TestClient) -> None:
    bad_domain = auth_client.post(
        "/api/v1/hosted-zones",
        json={"domain_name": "invalid..domain", "zone_type": "PUBLIC"},
    )
    assert bad_domain.status_code == 422

    missing_vpc = auth_client.post(
        "/api/v1/hosted-zones",
        json={"domain_name": "priv.example.local", "zone_type": "PRIVATE"},
    )
    assert missing_vpc.status_code == 422

    dup = auth_client.post(
        "/api/v1/hosted-zones",
        json={"domain_name": "acme-cloud.io", "zone_type": "PUBLIC"},
    )
    assert dup.status_code == 409
    assert dup.json()["error"]["code"] == "HOSTED_ZONE_ALREADY_EXISTS"


def test_update_and_cascade_delete_hosted_zone(
    auth_client: TestClient, db_session: Session
) -> None:
    zones_res = auth_client.get("/api/v1/hosted-zones", params={"search": "acme-cloud.io"})
    zone_id = zones_res.json()["items"][0]["id"]

    patch_res = auth_client.patch(
        f"/api/v1/hosted-zones/{zone_id}",
        json={"comment": "Updated comment"},
    )
    assert patch_res.status_code == 200
    assert patch_res.json()["comment"] == "Updated comment"

    del_res = auth_client.delete(f"/api/v1/hosted-zones/{zone_id}")
    assert del_res.status_code == 204

    get_res = auth_client.get(f"/api/v1/hosted-zones/{zone_id}")
    assert get_res.status_code == 404

    remaining = db_session.scalars(
        select(DnsRecord).where(DnsRecord.hosted_zone_id == zone_id)
    ).all()
    assert remaining == []


def test_cross_account_hosted_zone_access_returns_403(
    auth_client: TestClient, db_session: Session
) -> None:
    other_account = AwsAccount(
        id="999988887777",
        account_alias="other-org",
        organization_id="o-other123",
        billing_plan="Basic",
        created_at="2026-12-01T00:00:00Z",
    )
    db_session.add(other_account)
    other_zone = HostedZone(
        id="Z999OTHERACCOUNT1",
        account_id=other_account.id,
        domain_name="secret-other.io",
        zone_type="PUBLIC",
        comment="",
        name_servers_json=json.dumps(["ns-1.awsdns-01.com"]),
        caller_reference=str(uuid.uuid4()),
        created_at="2026-12-01T00:00:00Z",
        updated_at="2026-12-01T00:00:00Z",
    )
    db_session.add(other_zone)
    db_session.commit()

    res = auth_client.get(f"/api/v1/hosted-zones/{other_zone.id}")
    assert res.status_code == 403
    assert res.json()["error"]["code"] == "ACCOUNT_ACCESS_DENIED"
