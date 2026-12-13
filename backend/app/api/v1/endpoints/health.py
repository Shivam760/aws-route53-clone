from __future__ import annotations

from fastapi import APIRouter

from app.api.v1.deps import DbSession
from app.core.config import get_settings
from app.db.session import check_db_health
from app.schemas.common import HealthResponse

router = APIRouter(tags=["Health"])


@router.get("/health", response_model=HealthResponse, summary="Liveness & SQLite health check")
def health_check(db: DbSession) -> HealthResponse:
    settings = get_settings()
    db_status = check_db_health(db)
    return HealthResponse(
        status="ok",
        service=settings.app_name,
        database=str(db_status["database"]),
        foreign_keys_enabled=bool(db_status["foreign_keys_enabled"]),
    )
