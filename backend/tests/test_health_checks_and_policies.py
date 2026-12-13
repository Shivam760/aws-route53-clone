from __future__ import annotations

import json


def test_health_checks_and_policies_require_auth(client):
    assert client.get("/api/v1/health-checks").status_code == 401
    assert client.get("/api/v1/traffic-policies").status_code == 401


def test_health_checks_crud_and_status_simulation(auth_client):
    create_res = auth_client.post(
        "/api/v1/health-checks",
        json={
            "name": "api-primary-check",
            "protocol": "HTTPS",
            "target": "api.acme-cloud.io",
            "port": 443,
            "resource_path": "/health",
            "request_interval": 30,
            "failure_threshold": 3,
            "status": "HEALTHY",
        },
    )
    assert create_res.status_code == 201
    hc = create_res.json()
    assert hc["status"] == "HEALTHY"
    assert hc["protocol"] == "HTTPS"

    list_res = auth_client.get("/api/v1/health-checks", params={"search": "api-primary"})
    assert list_res.status_code == 200
    assert list_res.json()["total"] == 1

    patch_res = auth_client.patch(
        f"/api/v1/health-checks/{hc['id']}",
        json={"status": "UNHEALTHY"},
    )
    assert patch_res.status_code == 200
    assert patch_res.json()["status"] == "UNHEALTHY"

    del_res = auth_client.delete(f"/api/v1/health-checks/{hc['id']}")
    assert del_res.status_code == 204
    assert auth_client.get("/api/v1/health-checks").json()["total"] == 0


def test_traffic_policies_crud_json_validation_and_versioning(auth_client):
    bad_res = auth_client.post(
        "/api/v1/traffic-policies",
        json={
            "name": "bad-json",
            "routing_strategy": "WEIGHTED",
            "document_json": "{not valid json",
        },
    )
    assert bad_res.status_code == 422

    doc = json.dumps({"AWSPolicyFormatVersion": "2015-10-01", "RecordType": "A"})
    create_res = auth_client.post(
        "/api/v1/traffic-policies",
        json={
            "name": "weighted-edge-policy",
            "routing_strategy": "WEIGHTED",
            "document_json": doc,
            "comment": "50/50 split",
        },
    )
    assert create_res.status_code == 201
    tp = create_res.json()
    assert tp["version"] == 1

    updated_doc = json.dumps({"AWSPolicyFormatVersion": "2015-10-01", "RecordType": "AAAA"})
    patch_res = auth_client.patch(
        f"/api/v1/traffic-policies/{tp['id']}",
        json={"document_json": updated_doc},
    )
    assert patch_res.status_code == 200
    assert patch_res.json()["version"] == 2

    del_res = auth_client.delete(f"/api/v1/traffic-policies/{tp['id']}")
    assert del_res.status_code == 204
    assert auth_client.get("/api/v1/traffic-policies").json()["total"] == 0
