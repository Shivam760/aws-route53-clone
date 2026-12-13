from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, Field

RecordType = Literal["A", "AAAA", "CNAME", "TXT", "MX", "NS", "PTR", "SRV", "CAA"]
RoutingPolicy = Literal["SIMPLE"]


class DnsRecordCreate(BaseModel):
    name: str = Field(default="", max_length=253)
    record_type: RecordType
    ttl: int = Field(default=300, ge=0, le=2147483647)
    values: list[str] = Field(min_length=1)
    routing_policy: RoutingPolicy = "SIMPLE"


class DnsRecordUpdate(BaseModel):
    name: str | None = Field(default=None, max_length=253)
    ttl: int | None = Field(default=None, ge=0, le=2147483647)
    values: list[str] | None = Field(default=None, min_length=1)


class BulkDeleteRecordsRequest(BaseModel):
    record_ids: list[str] = Field(min_length=1, max_length=200)
    confirm_system_default: bool = False


class BulkDeleteRecordsResponse(BaseModel):
    deleted_count: int
    deleted_ids: list[str]


class BulkUpdateTtlRequest(BaseModel):
    record_ids: list[str] = Field(min_length=1, max_length=200)
    ttl: int = Field(ge=0, le=2147483647)


class BulkUpdateTtlResponse(BaseModel):
    updated_count: int
    updated_ids: list[str]


class DnsRecordOut(BaseModel):
    id: str
    hosted_zone_id: str
    name: str
    record_type: RecordType
    ttl: int
    routing_policy: RoutingPolicy
    values: list[str]
    is_system_default: bool
    created_at: str
    updated_at: str
