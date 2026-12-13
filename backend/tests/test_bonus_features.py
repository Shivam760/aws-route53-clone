from __future__ import annotations

from fastapi.testclient import TestClient


def _create_zone(auth_client: TestClient, domain: str = "bonus-test.io") -> str:
    res = auth_client.post(
        "/api/v1/hosted-zones",
        json={"domain_name": domain, "zone_type": "PUBLIC", "comment": "Bonus test"},
    )
    assert res.status_code == 201
    return str(res.json()["id"])


def test_export_hosted_zone_json_and_bind(auth_client: TestClient) -> None:
    zone_id = _create_zone(auth_client, "export-test.io")
    auth_client.post(
        f"/api/v1/hosted-zones/{zone_id}/records",
        json={"name": "www", "record_type": "A", "ttl": 300, "values": ["192.0.2.10"]},
    )
    auth_client.post(
        f"/api/v1/hosted-zones/{zone_id}/records",
        json={"name": "@", "record_type": "MX", "ttl": 3600, "values": ["10 mail.export-test.io"]},
    )

    json_res = auth_client.get(f"/api/v1/hosted-zones/{zone_id}/export", params={"format": "json"})
    assert json_res.status_code == 200
    assert "export-test.io.json" in json_res.headers.get("content-disposition", "")
    payload = json_res.json()
    assert payload["hosted_zone"]["domain_name"] == "export-test.io"
    assert len(payload["records"]) == 3

    bind_res = auth_client.get(f"/api/v1/hosted-zones/{zone_id}/export", params={"format": "bind"})
    assert bind_res.status_code == 200
    assert "export-test.io.zone" in bind_res.headers.get("content-disposition", "")
    text = bind_res.text
    assert "$ORIGIN export-test.io." in text
    assert "www" in text
    assert "192.0.2.10" in text
    assert "10 mail.export-test.io." in text


def test_bind_import_preview_validation_errors_and_commit(auth_client: TestClient) -> None:
    zone_id = _create_zone(auth_client, "import-test.io")
    auth_client.post(
        f"/api/v1/hosted-zones/{zone_id}/records",
        json={"name": "api", "record_type": "A", "ttl": 300, "values": ["192.0.2.1"]},
    )

    bad_bind = """
$ORIGIN import-test.io.
$TTL 5m
web IN A 999.999.1.1
@   IN CNAME external.other.io.
"""
    preview_err = auth_client.post(
        f"/api/v1/hosted-zones/{zone_id}/import-bind",
        json={"bind_content": bad_bind, "conflict_strategy": "skip", "dry_run": True},
    )
    assert preview_err.status_code == 200
    err_body = preview_err.json()
    assert err_body["can_import"] is False
    assert len(err_body["errors"]) == 2

    commit_blocked = auth_client.post(
        f"/api/v1/hosted-zones/{zone_id}/import-bind",
        json={"bind_content": bad_bind, "conflict_strategy": "skip", "dry_run": False},
    )
    assert commit_blocked.status_code == 422

    good_bind = """
$ORIGIN import-test.io.
$TTL 300
api 300 IN A 192.0.2.99
web 600 IN A 192.0.2.10
    600 IN A 192.0.2.11
_dmarc IN TXT "v=DMARC1; p=none;"
"""
    preview_ok = auth_client.post(
        f"/api/v1/hosted-zones/{zone_id}/import-bind",
        json={"bind_content": good_bind, "conflict_strategy": "skip", "dry_run": True},
    )
    assert preview_ok.status_code == 200
    p_data = preview_ok.json()
    assert p_data["can_import"] is True
    assert p_data["created_count"] == 2
    assert p_data["skipped_count"] == 1

    commit_ok = auth_client.post(
        f"/api/v1/hosted-zones/{zone_id}/import-bind",
        json={"bind_content": good_bind, "conflict_strategy": "overwrite", "dry_run": False},
    )
    assert commit_ok.status_code == 200
    c_data = commit_ok.json()
    assert c_data["created_count"] == 2
    assert c_data["updated_count"] == 1

    records = auth_client.get(f"/api/v1/hosted-zones/{zone_id}/records").json()["items"]
    api_rec = next(r for r in records if r["name"] == "api.import-test.io")
    assert api_rec["values"] == ["192.0.2.99"]
    web_rec = next(r for r in records if r["name"] == "web.import-test.io")
    assert web_rec["values"] == ["192.0.2.10", "192.0.2.11"]


def test_bulk_ttl_update_and_bulk_delete_records(auth_client: TestClient) -> None:
    zone_id = _create_zone(auth_client, "bulk-ops.io")
    r1 = auth_client.post(
        f"/api/v1/hosted-zones/{zone_id}/records",
        json={"name": "a1", "record_type": "A", "ttl": 300, "values": ["192.0.2.1"]},
    ).json()
    r2 = auth_client.post(
        f"/api/v1/hosted-zones/{zone_id}/records",
        json={"name": "a2", "record_type": "A", "ttl": 300, "values": ["192.0.2.2"]},
    ).json()

    ttl_res = auth_client.post(
        f"/api/v1/hosted-zones/{zone_id}/records/bulk-ttl",
        json={"record_ids": [r1["id"], r2["id"]], "ttl": 60},
    )
    assert ttl_res.status_code == 200
    assert ttl_res.json()["updated_count"] == 2

    records_after_ttl = auth_client.get(f"/api/v1/hosted-zones/{zone_id}/records").json()["items"]
    ns_rec = next(r for r in records_after_ttl if r["record_type"] == "NS")
    assert all(r["ttl"] == 60 for r in records_after_ttl if r["id"] in (r1["id"], r2["id"]))

    # System NS record protected in bulk delete without confirm flag
    blocked = auth_client.post(
        f"/api/v1/hosted-zones/{zone_id}/records/bulk-delete",
        json={"record_ids": [r1["id"], ns_rec["id"]], "confirm_system_default": False},
    )
    assert blocked.status_code == 400

    del_res = auth_client.post(
        f"/api/v1/hosted-zones/{zone_id}/records/bulk-delete",
        json={"record_ids": [r1["id"], r2["id"]], "confirm_system_default": False},
    )
    assert del_res.status_code == 200
    assert del_res.json()["deleted_count"] == 2

    remaining = auth_client.get(f"/api/v1/hosted-zones/{zone_id}/records").json()["items"]
    assert len(remaining) == 1
    assert remaining[0]["id"] == ns_rec["id"]
