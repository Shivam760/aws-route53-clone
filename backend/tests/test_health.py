from __future__ import annotations

from fastapi.testclient import TestClient


def test_health_check_reports_sqlite_and_foreign_keys(client: TestClient) -> None:
    response = client.get("/api/v1/health")
    assert response.status_code == 200
    payload = response.json()
    assert payload["status"] == "ok"
    assert payload["database"] == "sqlite:connected"
    assert payload["foreign_keys_enabled"] is True


def test_mock_context_returns_demo_sandbox_account(client: TestClient) -> None:
    response = client.get("/api/v1/auth/mock-context")
    assert response.status_code == 200
    payload = response.json()
    assert payload["sandbox_account"]["account_id"] == "123456789012"
    assert len(payload["demo_credentials"]) == 2
