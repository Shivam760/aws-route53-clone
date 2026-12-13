from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, Field

PrincipalType = Literal["IAM_USER", "ROOT"]


class LoginRequest(BaseModel):
    principal_type: PrincipalType = "IAM_USER"
    account_identifier: str | None = Field(default=None, max_length=64)
    username_or_email: str = Field(min_length=1, max_length=255)
    password: str = Field(min_length=1, max_length=255)


class UserOut(BaseModel):
    id: str
    username: str
    email: str
    display_name: str
    principal_type: PrincipalType
    arn: str
    role_label: str


class AwsAccountOut(BaseModel):
    id: str
    account_alias: str
    organization_id: str
    billing_plan: str


class MockVpcOut(BaseModel):
    id: str
    region: str
    name: str
    cidr_block: str


class AuthSessionResponse(BaseModel):
    user: UserOut
    account: AwsAccountOut
    access_token: str
    expires_at: str


class MeResponse(BaseModel):
    user: UserOut
    account: AwsAccountOut
    available_vpcs: list[MockVpcOut]
