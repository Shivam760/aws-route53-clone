from __future__ import annotations

from collections.abc import Generator
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, event
from sqlalchemy.orm import Session, sessionmaker

from app.core.config import get_settings
from app.db.base import Base
from app.db.seed import seed_database
from app.db.session import _configure_sqlite_pragmas, get_db
from app.main import create_app


@pytest.fixture()
def db_session(tmp_path: Path) -> Generator[Session, None, None]:
    db_file = tmp_path / "test_route53.db"
    engine = create_engine(
        f"sqlite:///{db_file}",
        connect_args={"check_same_thread": False},
        future=True,
    )
    event.listen(engine, "connect", _configure_sqlite_pragmas)
    Base.metadata.create_all(bind=engine)
    TestingSession = sessionmaker(
        bind=engine, autoflush=False, autocommit=False, expire_on_commit=False
    )
    session = TestingSession()
    try:
        yield session
    finally:
        session.close()
        engine.dispose()


@pytest.fixture()
def client(db_session: Session) -> Generator[TestClient, None, None]:
    app = create_app()

    def override_get_db() -> Generator[Session, None, None]:
        yield db_session

    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as test_client:
        yield test_client


@pytest.fixture()
def seeded_client(client: TestClient, db_session: Session) -> TestClient:
    seed_database(db_session)
    return client


@pytest.fixture()
def auth_client(seeded_client: TestClient) -> TestClient:
    settings = get_settings()
    response = seeded_client.post(
        "/api/v1/auth/login",
        json={
            "principal_type": "IAM_USER",
            "account_identifier": settings.demo_account_alias,
            "username_or_email": "dns-admin",
            "password": settings.demo_iam_password,
        },
    )
    assert response.status_code == 200
    return seeded_client
