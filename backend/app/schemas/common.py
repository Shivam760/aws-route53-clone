from __future__ import annotations

from pydantic import BaseModel, Field


class PaginatedResponse[T](BaseModel):
    """Standard paginated list envelope matching API specification."""

    items: list[T]
    total: int = Field(ge=0)
    page: int = Field(ge=1)
    page_size: int = Field(ge=1)
    total_pages: int = Field(ge=0)


class MessageResponse(BaseModel):
    message: str


class HealthResponse(BaseModel):
    status: str
    service: str
    database: str
    foreign_keys_enabled: bool
