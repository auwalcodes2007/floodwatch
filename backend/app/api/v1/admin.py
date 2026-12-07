"""Admin authentication, dashboard, and moderation endpoints (FR-01, FR-02, FR-09, FR-13, FR-14)."""

from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import and_, func, or_, select
from sqlalchemy.orm import Session

from app.api.deps import get_current_admin
from app.core.config import get_settings
from app.core.security import create_access_token, verify_password
from app.db.session import get_db
from app.models.admin import Admin
from app.models.area import Area
from app.models.confirmation import Confirmation
from app.models.submission import Submission
from app.schemas.admin import (
    AdminAreaOut,
    AdminDashboardOut,
    AdminLoginRequest,
    AdminSubmissionOut,
    ClearAreaOut,
    RemoveSubmissionOut,
    TokenResponse,
)

router = APIRouter(prefix="/admin", tags=["admin"])


def _recalculate_area_count_and_priority(db: Session, area: Area) -> None:
    """Recompute an Area's report_count (active submissions + confirmations) and priority."""
    filters = [
        Submission.area_id == area.id,
        Submission.is_removed.is_(False),
    ]
    if area.cleared_at is not None:
        filters.append(Submission.created_at > area.cleared_at)

    active_submissions = db.scalar(select(func.count(Submission.id)).where(*filters)) or 0
    active_confirmations = (
        db.scalar(
            select(func.count(Confirmation.id))
            .join(Submission, Confirmation.submission_id == Submission.id)
            .where(*filters)
        )
        or 0
    )

    area.report_count = active_submissions + active_confirmations
    settings = get_settings()
    area.update_priority(
        medium_threshold=settings.MEDIUM_PRIORITY_THRESHOLD,
        high_threshold=settings.HIGH_PRIORITY_THRESHOLD,
    )


@router.post("/login", response_model=TokenResponse, summary="Authenticate Admin and issue JWT")
def admin_login(
    payload: AdminLoginRequest,
    db: Session = Depends(get_db),
) -> TokenResponse:
    """Verify admin email and password against the database and return a Bearer JWT."""
    normalized_email = payload.email.strip().lower()
    admin = db.scalar(select(Admin).where(Admin.email == normalized_email))

    if admin is None or not verify_password(payload.password, admin.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
        )

    token = create_access_token(admin_id=admin.id, email=admin.email)
    return TokenResponse(access_token=token)


@router.get("/dashboard", response_model=AdminDashboardOut, summary="View Admin flood dashboard")
def get_admin_dashboard(
    _admin: Admin = Depends(get_current_admin),
    db: Session = Depends(get_db),
) -> AdminDashboardOut:
    """Return total active reports, LGA priority summaries, and active reports with exact GPS."""
    areas = list(
        db.scalars(select(Area).order_by(Area.report_count.desc(), Area.name.asc())).all()
    )

    active_filter = and_(
        Submission.is_removed.is_(False),
        or_(Area.cleared_at.is_(None), Submission.created_at > Area.cleared_at),
    )
    rows = db.execute(
        select(Submission, Area.name)
        .join(Area, Submission.area_id == Area.id)
        .where(active_filter)
        .order_by(Submission.created_at.desc())
    ).all()

    submission_ids = [submission.id for submission, _ in rows]
    confirmation_counts: dict[int, int] = {}
    if submission_ids:
        confirmation_counts = dict(
            db.execute(
                select(Confirmation.submission_id, func.count(Confirmation.id))
                .where(Confirmation.submission_id.in_(submission_ids))
                .group_by(Confirmation.submission_id)
            ).all()
        )

    active_submissions = [
        AdminSubmissionOut(
            id=submission.id,
            area_id=submission.area_id,
            area_name=area_name,
            photo_url=submission.photo_url,
            description=submission.description,
            latitude=submission.latitude,
            longitude=submission.longitude,
            hide_location=submission.hide_location,
            confirmation_count=confirmation_counts.get(submission.id, 0),
            created_at=submission.created_at,
        )
        for submission, area_name in rows
    ]

    total_reports = sum(area.report_count for area in areas)
    multi_lga_active = sum(1 for area in areas if area.report_count > 0) > 1

    return AdminDashboardOut(
        total_reports=total_reports,
        multi_lga_active=multi_lga_active,
        areas=[AdminAreaOut.model_validate(area) for area in areas],
        active_submissions=active_submissions,
    )


@router.delete(
    "/submissions/{submission_id}",
    response_model=RemoveSubmissionOut,
    summary="Remove a false or duplicate flood report",
)
def remove_submission(
    submission_id: int,
    _admin: Admin = Depends(get_current_admin),
    db: Session = Depends(get_db),
) -> RemoveSubmissionOut:
    """Soft-remove a submission (is_removed = True) and recalculate its LGA count and priority."""
    submission = db.get(Submission, submission_id)
    if submission is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Submission not found.",
        )

    area = db.get(Area, submission.area_id)
    if area is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Associated area not found.",
        )

    submission.is_removed = True
    db.flush()
    _recalculate_area_count_and_priority(db, area)
    db.commit()
    db.refresh(submission)
    db.refresh(area)

    return RemoveSubmissionOut(
        submission_id=submission.id,
        is_removed=submission.is_removed,
        area_id=area.id,
        area_report_count=area.report_count,
        area_priority_level=area.priority_level,
    )


@router.post(
    "/areas/{area_id}/clear",
    response_model=ClearAreaOut,
    summary="Mark flooding in an LGA as cleared",
)
def clear_area(
    area_id: int,
    _admin: Admin = Depends(get_current_admin),
    db: Session = Depends(get_db),
) -> Area:
    """Set cleared_at, reset LGA report_count to 0, and reset priority_level to low."""
    area = db.get(Area, area_id)
    if area is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Area not found.",
        )

    settings = get_settings()
    area.cleared_at = datetime.now(timezone.utc)
    area.report_count = 0
    area.update_priority(
        medium_threshold=settings.MEDIUM_PRIORITY_THRESHOLD,
        high_threshold=settings.HIGH_PRIORITY_THRESHOLD,
    )

    db.commit()
    db.refresh(area)
    return area
