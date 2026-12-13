from __future__ import annotations

from pydantic import BaseModel, ConfigDict


class AuditLogOut(BaseModel):
    """Serialized console audit log entry."""

    model_config = ConfigDict(from_attributes=True)

    id: str
    action: str
    resource_type: str
    resource_id: str
    summary: str
    created_at: str
