from __future__ import annotations

from fastapi import APIRouter

from app.api.v1.endpoints import (
    audit_logs,
    auth,
    dns_records,
    health,
    health_checks,
    hosted_zones,
    traffic_policies,
)

api_router = APIRouter()
api_router.include_router(health.router)
api_router.include_router(auth.router)
api_router.include_router(audit_logs.router)
api_router.include_router(hosted_zones.router)
api_router.include_router(dns_records.router)
api_router.include_router(health_checks.router)
api_router.include_router(traffic_policies.router)
