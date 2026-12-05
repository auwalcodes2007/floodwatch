"""Pydantic schemas for Sprint 1 Admin authentication, dashboard, and moderation."""

from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field

from app.models.area import PriorityLevel


class AdminLoginRequest(BaseModel):
    """JSON credentials payload for POST /api/v1/admin/login."""

    email: str = Field(..., min_length=3, max_length=255)
    password: str = Field(..., min_length=1)


class TokenResponse(BaseModel):
    """Bearer JWT returned after successful admin authentication."""

    access_token: str
    token_type: str = "bearer"


class AdminAreaOut(BaseModel):
    """Per-LGA summary including priority level shown on the Admin dashboard (FR-09, FR-13)."""

    id: int
    name: str
    report_count: int
    priority_level: PriorityLevel
    cleared_at: datetime | None = None

    model_config = ConfigDict(from_attributes=True)


class AdminSubmissionOut(BaseModel):
    """Active flood submission with exact coordinates visible only to Admin (FR-05, FR-13)."""

    id: int
    area_id: int
    area_name: str
    photo_url: str
    description: str
    latitude: float
    longitude: float
    hide_location: bool
    confirmation_count: int
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class AdminDashboardOut(BaseModel):
    """Aggregated Admin dashboard payload across all Abuja Area Councils (FR-07, FR-13)."""

    total_reports: int
    multi_lga_active: bool
    areas: list[AdminAreaOut]
    active_submissions: list[AdminSubmissionOut]


class RemoveSubmissionOut(BaseModel):
    """Result of soft-removing a submission via DELETE /api/v1/admin/submissions/{id} (FR-14)."""

    submission_id: int
    is_removed: bool
    area_id: int
    area_report_count: int
    area_priority_level: PriorityLevel


class ClearAreaOut(BaseModel):
    """Updated Area state after marking flooding cleared via POST /api/v1/admin/areas/{id}/clear (FR-14)."""

    id: int
    name: str
    report_count: int
    priority_level: PriorityLevel
    cleared_at: datetime

    model_config = ConfigDict(from_attributes=True)
