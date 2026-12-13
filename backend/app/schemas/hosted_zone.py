from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, Field

from app.schemas.auth import MockVpcOut

ZoneType = Literal["PUBLIC", "PRIVATE"]


class HostedZoneCreate(BaseModel):
    domain_name: str = Field(min_length=1, max_length=253)
    zone_type: ZoneType = "PUBLIC"
    comment: str = Field(default="", max_length=256)
    vpc_id: str | None = Field(default=None, max_length=32)


class HostedZoneUpdate(BaseModel):
    comment: str | None = Field(default=None, max_length=256)
    vpc_id: str | None = Field(default=None, max_length=32)


class BindImportRequest(BaseModel):
    bind_content: str = Field(min_length=1, max_length=500_000)
    conflict_strategy: Literal["skip", "overwrite"] = "skip"
    dry_run: bool = True


class BindImportErrorItem(BaseModel):
    line_number: int
    raw_line: str
    message: str


class BindImportPreviewItem(BaseModel):
    name: str
    record_type: str
    ttl: int
    values: list[str]
    action: Literal["create", "update", "skip"]


class BindImportResponse(BaseModel):
    dry_run: bool
    can_import: bool
    created_count: int
    updated_count: int
    skipped_count: int
    preview_items: list[BindImportPreviewItem]
    errors: list[BindImportErrorItem]


class HostedZoneOut(BaseModel):
    id: str
    domain_name: str
    zone_type: ZoneType
    comment: str
    vpc: MockVpcOut | None = None
    name_servers: list[str]
    record_count: int = Field(ge=0)
    created_at: str
    updated_at: str
