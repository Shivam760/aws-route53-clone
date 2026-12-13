from __future__ import annotations


def test_audit_logs_require_authentication(client):
    res = client.get("/api/v1/audit-logs")
    assert res.status_code == 401


def test_audit_logs_record_zone_and_record_mutations(auth_client):
    create_zone = auth_client.post(
        "/api/v1/hosted-zones",
        json={"domain_name": "audit-check.io", "zone_type": "PUBLIC", "comment": "audit"},
    )
    assert create_zone.status_code == 201
    zone_id = create_zone.json()["id"]

    create_rec = auth_client.post(
        f"/api/v1/hosted-zones/{zone_id}/records",
        json={
            "name": "www",
            "record_type": "A",
            "ttl": 300,
            "values": ["192.0.2.50"],
            "routing_policy": "SIMPLE",
        },
    )
    assert create_rec.status_code == 201

    logs_res = auth_client.get("/api/v1/audit-logs", params={"search": "audit-check.io"})
    assert logs_res.status_code == 200
    body = logs_res.json()
    assert body["total"] >= 1
    assert any("audit-check.io" in item["summary"] for item in body["items"])

    rec_logs_res = auth_client.get("/api/v1/audit-logs", params={"search": "www.audit-check.io"})
    assert rec_logs_res.status_code == 200
    assert rec_logs_res.json()["total"] >= 1
