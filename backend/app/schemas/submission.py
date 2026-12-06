from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field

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


class PublicSubmissionOut(BaseModel):
    """Public map representation of an active flood submission (FR-05, FR-10, FR-11)."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    area_id: int
    area_name: str
    photo_url: str
    description: str
    hide_location: bool
    # When hide_location=True, these are approximate LGA coordinates—never exact GPS.
    latitude: float
    longitude: float
    confirmations_count: int
    confirmed_by_me: bool = False
    is_own_report: bool = False
    created_at: datetime


class ConfirmSubmissionRequest(BaseModel):
    """Payload for confirming an existing flood report ('I see this too', FR-10)."""

    device_id: str = Field(min_length=8, max_length=128)


class ConfirmSubmissionResponse(BaseModel):
    """Response returned after a unique per-device confirmation is recorded."""

    submission_id: int
    area_id: int
    area_name: str
    area_report_count: int
    confirmations_count: int
    confirmed_by_me: bool = True
