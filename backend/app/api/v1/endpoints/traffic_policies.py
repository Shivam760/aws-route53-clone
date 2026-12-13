from __future__ import annotations

from typing import Annotated

from fastapi import APIRouter, Query, Response, status

from app.api.v1.deps import CurrentUser, DbSession
from app.schemas.common import PaginatedResponse
from app.schemas.traffic_policy import (
    RoutingStrategy,
    TrafficPolicyCreate,
    TrafficPolicyOut,
    TrafficPolicyUpdate,
)
from app.services.traffic_policy_service import TrafficPolicyService

router = APIRouter(prefix="/traffic-policies", tags=["Traffic Policies"])
traffic_policy_service = TrafficPolicyService()


@router.get("", response_model=PaginatedResponse[TrafficPolicyOut])
def list_traffic_policies(
    current_user: CurrentUser,
    db: DbSession,
    search: Annotated[str | None, Query(max_length=128)] = None,
    routing_strategy: Annotated[RoutingStrategy | None, Query()] = None,
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: Annotated[int, Query(ge=1, le=100)] = 25,
) -> PaginatedResponse[TrafficPolicyOut]:
    return traffic_policy_service.list_policies(
        db,
        current_user.account_id,
        search=search,
        routing_strategy=routing_strategy,
        page=page,
        page_size=page_size,
    )


@router.post("", response_model=TrafficPolicyOut, status_code=status.HTTP_201_CREATED)
def create_traffic_policy(
    payload: TrafficPolicyCreate,
    current_user: CurrentUser,
    db: DbSession,
) -> TrafficPolicyOut:
    return traffic_policy_service.create_policy(db, current_user, payload)


@router.patch("/{policy_id}", response_model=TrafficPolicyOut)
def update_traffic_policy(
    policy_id: str,
    payload: TrafficPolicyUpdate,
    current_user: CurrentUser,
    db: DbSession,
) -> TrafficPolicyOut:
    return traffic_policy_service.update_policy(db, current_user, policy_id, payload)


@router.delete("/{policy_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_traffic_policy(
    policy_id: str,
    current_user: CurrentUser,
    db: DbSession,
) -> Response:
    traffic_policy_service.delete_policy(db, current_user, policy_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
