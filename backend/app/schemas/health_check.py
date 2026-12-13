from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator

HealthProtocol = Literal["HTTP", "HTTPS", "TCP"]
HealthStatus = Literal["HEALTHY", "UNHEALTHY"]


class HealthCheckCreate(BaseModel):
    name: str = Field(min_length=1, max_length=128)
    protocol: HealthProtocol
    target: str = Field(min_length=1, max_length=255)
    port: int = Field(ge=1, le=65535)
    resource_path: str | None = Field(default=None, max_length=255)
    request_interval: Literal[10, 30] = 30
    failure_threshold: int = Field(default=3, ge=1, le=10)
    status: HealthStatus = "HEALTHY"

    @field_validator("name", "target")
    @classmethod
    def strip_required(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Value cannot be blank.")
        return cleaned

    @field_validator("resource_path")
    @classmethod
    def clean_path(cls, value: str | None) -> str | None:
        if value is None:
            return None
        cleaned = value.strip()
        return cleaned or None


class HealthCheckUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=128)
    status: HealthStatus | None = None
    request_interval: Literal[10, 30] | None = None
    failure_threshold: int | None = Field(default=None, ge=1, le=10)

    @field_validator("name")
    @classmethod
    def strip_name(cls, value: str | None) -> str | None:
        if value is None:
            return None
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Name cannot be blank.")
        return cleaned


class HealthCheckOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    name: str
    protocol: HealthProtocol
    target: str
    port: int
    resource_path: str | None
    request_interval: int
    failure_threshold: int
    status: HealthStatus
    created_at: str
    updated_at: str
