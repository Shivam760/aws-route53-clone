from __future__ import annotations

import os
from functools import lru_cache
from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict


def _default_database_url() -> str:
    # Vercel serverless functions have a read-only filesystem except /tmp.
    if os.environ.get("VERCEL"):
        return "sqlite:////tmp/route53.db"
    return "sqlite:///./data/route53.db"


class Settings(BaseSettings):
    """Application settings loaded from environment variables or .env file."""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    app_name: str = "AWS Route 53 Clone API"
    app_env: str = "development"
    api_v1_prefix: str = "/api/v1"
    database_url: str = _default_database_url()
    session_secret_key: str = "dev-secret-change-in-production"
    session_cookie_name: str = "r53_session"
    session_cookie_secure: bool = False
    session_ttl_hours: int = 168
    cors_origins: str = "http://localhost:3000,http://127.0.0.1:3000"
    seed_demo_data: bool = True
    demo_account_id: str = "123456789012"
    demo_account_alias: str = "acme-prod-dns"
    demo_iam_password: str = "Route53DemoUser!"
    demo_root_password: str = "Route53DemoRoot!"

    @property
    def cors_origin_list(self) -> list[str]:
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]

    @property
    def sqlite_file_path(self) -> Path | None:
        if self.database_url.startswith("sqlite:///"):
            raw = self.database_url.removeprefix("sqlite:///")
            if raw == ":memory:":
                return None
            return Path(raw)
        return None


@lru_cache
def get_settings() -> Settings:
    return Settings()
