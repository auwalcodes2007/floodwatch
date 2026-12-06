from datetime import datetime

from pydantic import BaseModel, ConfigDict

from app.models.area import PriorityLevel


class SubmissionCreateResponse(BaseModel):
    """Public response returned after a live flood report is validated and stored."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    area_id: int
    area_name: str
    area_report_count: int
    area_priority_level: PriorityLevel
    photo_url: str
    description: str
    hide_location: bool
    # FR-05: None when hide_location=True so exact coordinates stay private on public APIs.
    latitude: float | None = None
    longitude: float | None = None
    created_at: datetime
