from __future__ import annotations

from fastapi import status

from app.core.exceptions import AppError


def not_implemented(feature: str) -> AppError:
    """Return a standardized 501 placeholder error during foundational stage."""
    return AppError(
        status_code=status.HTTP_501_NOT_IMPLEMENTED,
        code="NOT_IMPLEMENTED",
        message=f"{feature} will be implemented in the next stage.",
    )
