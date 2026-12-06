from datetime import datetime
from typing import Any

from pydantic import BaseModel, ConfigDict


class AreaOut(BaseModel):
    """Public Area (LGA) representation returned by GET /api/v1/areas."""

    id: int
    name: str
    boundary: dict[str, Any]
    report_count: int
    cleared_at: datetime | None = None

    model_config = ConfigDict(from_attributes=True)
