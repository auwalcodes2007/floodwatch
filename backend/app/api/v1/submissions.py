from datetime import datetime
import math
from typing import Annotated

from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, Request, UploadFile, status
from sqlalchemy import func, or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.config import Settings, get_settings
from app.db.session import get_db
from app.models.area import Area
from app.models.confirmation import Confirmation
from app.models.submission import Submission
from app.schemas.submission import (
    ConfirmSubmissionRequest,
    ConfirmSubmissionResponse,
    PublicSubmissionOut,
    SubmissionCreateResponse,
)
from app.services.geo import (
    OutsideFCTError,
    find_area_for_point,
    get_approximate_area_point,
)
from app.services.rate_limit import (
    RateLimitExceededError,
    enforce_submission_rate_limit,
    extract_client_ip,
)
from app.services.storage import (
    InvalidImageError,
    StorageConfigError,
    StorageUploadError,
    delete_flood_photo,
    upload_flood_photo,
    validate_image_bytes,
)

router = APIRouter(prefix="/submissions", tags=["submissions"])


@router.post(
    "",
    response_model=SubmissionCreateResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Submit a live-captured flood report",
)
def create_submission(
    request: Request,
    photo: Annotated[UploadFile, File(description="Live-captured flood photo (JPEG/PNG/WebP)")],
    description: Annotated[str, Form(description="Mandatory flood description")],
    latitude: Annotated[float, Form(description="GPS latitude locked at capture time")],
    longitude: Annotated[float, Form(description="GPS longitude locked at capture time")],
    device_id: Annotated[str, Form(description="Anonymous persistent device identifier")],
    is_live_capture: Annotated[bool, Form(description="Must be true; gallery uploads are rejected")],
    hide_location: Annotated[bool, Form(description="Hide exact GPS coordinates on public map")] = False,
    captured_at: Annotated[datetime | None, Form(description="Optional client capture timestamp")] = None,
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> SubmissionCreateResponse:
    """Validate live capture + Abuja FCT GPS, upload photo to Cloudinary, and store report."""
    # 1. Enforce FR-04 & FR-06: live camera capture only (no gallery uploads).
    if not is_live_capture:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Only live camera photos are allowed; gallery uploads are rejected.",
        )

    clean_description = description.strip()
    if len(clean_description) < 5 or len(clean_description) > 1000:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Description must be between 5 and 1000 characters.",
        )

    clean_device_id = device_id.strip()
    if len(clean_device_id) < 8 or len(clean_device_id) > 128:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="A valid device_id is required.",
        )

    if (
        not math.isfinite(latitude)
        or not math.isfinite(longitude)
        or not (-90.0 <= latitude <= 90.0)
        or not (-180.0 <= longitude <= 180.0)
    ):
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Valid GPS coordinates are required.",
        )

    # Read up to MAX_UPLOAD_BYTES + 1 to detect oversized uploads without unbounded memory use.
    photo_bytes = photo.file.read(settings.MAX_UPLOAD_BYTES + 1)
    try:
        validate_image_bytes(photo_bytes, photo.content_type, settings.MAX_UPLOAD_BYTES)
    except InvalidImageError as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=str(exc),
        ) from exc

    # 2. Enforce anti-abuse limits per device_id and client IP (FR-10 / NFR).
    client_ip = extract_client_ip(request)
    try:
        enforce_submission_rate_limit(
            db,
            device_id=clean_device_id,
            client_ip=client_ip,
            max_requests=settings.SUBMISSION_RATE_LIMIT_MAX,
            window_seconds=settings.SUBMISSION_RATE_LIMIT_WINDOW_SECONDS,
        )
    except RateLimitExceededError as exc:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail=str(exc),
            headers={"Retry-After": str(exc.retry_after_seconds)},
        ) from exc

    # 3. Geospatial validation BEFORE Cloudinary upload so out-of-FCT requests never upload media.
    try:
        matched_area = find_area_for_point(db, latitude=latitude, longitude=longitude)
    except OutsideFCTError as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=str(exc),
        ) from exc

    # 4. Upload to Cloudinary BEFORE DB writes so upload failures never touch Postgres.
    try:
        uploaded = upload_flood_photo(photo_bytes, settings)
    except StorageConfigError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=str(exc),
        ) from exc
    except StorageUploadError as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=str(exc),
        ) from exc

    # 5. Persist Submission and atomically update Area count + priority.
    #    If the DB commit fails, roll back Postgres and delete the uploaded Cloudinary asset.
    try:
        locked_area = db.scalar(
            select(Area).where(Area.id == matched_area.id).with_for_update()
        )
        if locked_area is None:
            raise RuntimeError("Matched Area no longer exists.")

        submission = Submission(
            area_id=locked_area.id,
            photo_url=uploaded.url,
            description=clean_description,
            latitude=latitude,
            longitude=longitude,
            hide_location=hide_location,
            device_id=clean_device_id,
        )
        db.add(submission)

        locked_area.report_count += 1
        locked_area.update_priority(
            medium_threshold=settings.MEDIUM_PRIORITY_THRESHOLD,
            high_threshold=settings.HIGH_PRIORITY_THRESHOLD,
        )

        db.commit()
        db.refresh(submission)
        db.refresh(locked_area)
    except Exception as exc:
        db.rollback()
        delete_flood_photo(uploaded.public_id, settings)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to save flood report. No data was recorded; please try again.",
        ) from exc

    return SubmissionCreateResponse(
        id=submission.id,
        area_id=locked_area.id,
        area_name=locked_area.name,
        area_report_count=locked_area.report_count,
        area_priority_level=locked_area.priority_level,
        photo_url=submission.photo_url,
        description=submission.description,
        hide_location=submission.hide_location,
        latitude=None if submission.hide_location else submission.latitude,
        longitude=None if submission.hide_location else submission.longitude,
        created_at=submission.created_at,
    )


@router.get(
    "",
    response_model=list[PublicSubmissionOut],
    summary="List active flood reports for the public live map",
)
def list_active_submissions(
    area_id: Annotated[int | None, Query(ge=1, description="Filter active reports by LGA ID")] = None,
    device_id: Annotated[str | None, Query(max_length=128, description="Optional anonymous device ID")] = None,
    db: Session = Depends(get_db),
) -> list[PublicSubmissionOut]:
    """Return active, non-removed, non-cleared flood reports (FR-05, FR-11, FR-12)."""
    stmt = (
        select(Submission, Area)
        .join(Area, Submission.area_id == Area.id)
        .where(
            Submission.is_removed.is_(False),
            or_(Area.cleared_at.is_(None), Submission.created_at > Area.cleared_at),
        )
        .order_by(Submission.created_at.desc(), Submission.id.desc())
    )
    if area_id is not None:
        stmt = stmt.where(Submission.area_id == area_id)

    rows = db.execute(stmt).all()
    if not rows:
        return []

    submission_ids = [submission.id for submission, _ in rows]

    counts_rows = db.execute(
        select(Confirmation.submission_id, func.count(Confirmation.id))
        .where(Confirmation.submission_id.in_(submission_ids))
        .group_by(Confirmation.submission_id)
    ).all()
    counts_by_id = {sub_id: int(count) for sub_id, count in counts_rows}

    clean_device_id = device_id.strip() if device_id else None
    confirmed_ids: set[int] = set()
    if clean_device_id:
        confirmed_ids = set(
            db.scalars(
                select(Confirmation.submission_id).where(
                    Confirmation.submission_id.in_(submission_ids),
                    Confirmation.device_id == clean_device_id,
                )
            ).all()
        )

    results: list[PublicSubmissionOut] = []
    for submission, area in rows:
        if submission.hide_location:
            # FR-05: Never leak exact GPS coordinates on public endpoints when hidden.
            public_lat, public_lon = get_approximate_area_point(
                area.boundary,
                seed=submission.id,
            )
        else:
            public_lat, public_lon = submission.latitude, submission.longitude

        results.append(
            PublicSubmissionOut(
                id=submission.id,
                area_id=area.id,
                area_name=area.name,
                photo_url=submission.photo_url,
                description=submission.description,
                hide_location=submission.hide_location,
                latitude=public_lat,
                longitude=public_lon,
                confirmations_count=counts_by_id.get(submission.id, 0),
                confirmed_by_me=submission.id in confirmed_ids,
                is_own_report=bool(clean_device_id and submission.device_id == clean_device_id),
                created_at=submission.created_at,
            )
        )

    return results


@router.post(
    "/{submission_id}/confirm",
    response_model=ConfirmSubmissionResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Confirm an existing flood report ('I see this too')",
)
def confirm_submission(
    submission_id: int,
    payload: ConfirmSubmissionRequest,
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> ConfirmSubmissionResponse:
    """Record one confirmation per device per submission and increment LGA count (FR-10)."""
    clean_device_id = payload.device_id.strip()
    if len(clean_device_id) < 8:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="A valid device_id is required.",
        )

    submission = db.scalar(select(Submission).where(Submission.id == submission_id))
    if submission is None or submission.is_removed:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Flood report not found or no longer active.",
        )

    locked_area = db.scalar(
        select(Area).where(Area.id == submission.area_id).with_for_update()
    )
    if locked_area is None or (
        locked_area.cleared_at is not None
        and submission.created_at <= locked_area.cleared_at
    ):
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Flood report is no longer active.",
        )

    if submission.device_id == clean_device_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="You cannot confirm your own flood report.",
        )

    already_confirmed = db.scalar(
        select(Confirmation.id).where(
            Confirmation.submission_id == submission_id,
            Confirmation.device_id == clean_device_id,
        )
    )
    if already_confirmed is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="You have already confirmed this flood report from this device.",
        )

    confirmation = Confirmation(
        submission_id=submission.id,
        device_id=clean_device_id,
    )
    db.add(confirmation)
    locked_area.report_count += 1
    locked_area.update_priority(
        medium_threshold=settings.MEDIUM_PRIORITY_THRESHOLD,
        high_threshold=settings.HIGH_PRIORITY_THRESHOLD,
    )

    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="You have already confirmed this flood report from this device.",
        ) from exc

    db.refresh(locked_area)
    confirmations_count = (
        db.scalar(
            select(func.count(Confirmation.id)).where(
                Confirmation.submission_id == submission.id
            )
        )
        or 0
    )

    return ConfirmSubmissionResponse(
        submission_id=submission.id,
        area_id=locked_area.id,
        area_name=locked_area.name,
        area_report_count=locked_area.report_count,
        confirmations_count=int(confirmations_count),
        confirmed_by_me=True,
    )
