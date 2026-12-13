from __future__ import annotations

import json
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator

RoutingStrategy = Literal["SIMPLE", "WEIGHTED", "LATENCY", "FAILOVER", "GEOLOCATION"]


class TrafficPolicyCreate(BaseModel):
    name: str = Field(min_length=1, max_length=128)
    routing_strategy: RoutingStrategy
    document_json: str = Field(min_length=2)
    comment: str | None = Field(default=None, max_length=512)

    @field_validator("name")
    @classmethod
    def strip_name(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Policy name cannot be blank.")
        return cleaned

    @field_validator("document_json")
    @classmethod
    def validate_json_object(cls, value: str) -> str:
        try:
            parsed = json.loads(value)
        except json.JSONDecodeError as exc:
            raise ValueError(f"Invalid policy JSON: {exc.msg}") from exc
        if not isinstance(parsed, dict):
            raise ValueError("Policy document must be a JSON object.")
        return json.dumps(parsed, indent=2)


class TrafficPolicyUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=128)
    routing_strategy: RoutingStrategy | None = None
    document_json: str | None = Field(default=None, min_length=2)
    comment: str | None = Field(default=None, max_length=512)

    @field_validator("name")
    @classmethod
    def strip_name(cls, value: str | None) -> str | None:
        if value is None:
            return None
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Policy name cannot be blank.")
        return cleaned

    @field_validator("document_json")
    @classmethod
    def validate_json_object(cls, value: str | None) -> str | None:
        if value is None:
            return None
        try:
            parsed = json.loads(value)
        except json.JSONDecodeError as exc:
            raise ValueError(f"Invalid policy JSON: {exc.msg}") from exc
        if not isinstance(parsed, dict):
            raise ValueError("Policy document must be a JSON object.")
        return json.dumps(parsed, indent=2)


class TrafficPolicyOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    name: str
    routing_strategy: RoutingStrategy
    version: int
    document_json: str
    comment: str | None
    created_at: str
    updated_at: str
