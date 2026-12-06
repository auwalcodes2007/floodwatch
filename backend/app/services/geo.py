from typing import Any

from shapely.geometry import Point, shape
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.area import Area


class OutsideFCTError(ValueError):
    """Raised when GPS coordinates do not fall inside any seeded Abuja FCT Area Council."""


def _extract_geometry(boundary: dict[str, Any]) -> dict[str, Any]:
    """Support either a raw GeoJSON geometry dict or a GeoJSON Feature wrapper."""
    if boundary.get("type") == "Feature" and isinstance(boundary.get("geometry"), dict):
        return boundary["geometry"]
    return boundary


def find_area_for_point(db: Session, latitude: float, longitude: float) -> Area:
    """Return the Abuja Area Council (LGA) containing (latitude, longitude).

    GeoJSON stores coordinates in (longitude, latitude) order, so Shapely's
    Point is constructed as Point(longitude, latitude).
    """
    point = Point(longitude, latitude)
    areas = db.scalars(select(Area).order_by(Area.id)).all()

    for area in areas:
        polygon = shape(_extract_geometry(area.boundary))
        # .covers() includes points on the boundary line as well as the interior.
        if polygon.covers(point):
            return area

    raise OutsideFCTError(
        "Your GPS coordinates are outside the Abuja FCT coverage area."
    )


def get_approximate_area_point(
    boundary: dict[str, Any],
    seed: int = 0,
) -> tuple[float, float]:
    """Return approximate (latitude, longitude) inside an LGA without leaking exact GPS.

    Used on public GET endpoints when hide_location=True (FR-05). Applies a tiny
    deterministic offset from `seed` around the polygon's representative point so
    multiple privacy-masked reports in the same LGA do not stack on one pixel.
    """
    polygon = shape(_extract_geometry(boundary))
    center = polygon.representative_point()

    # Small deterministic spiral offset (~0.004 to ~0.012 deg) independent of real GPS.
    if seed:
        angle = (seed * 137.508) % 360.0
        radius = 0.004 + ((seed % 5) * 0.002)
        import math

        rad = math.radians(angle)
        candidate = Point(
            center.x + radius * math.cos(rad),
            center.y + radius * math.sin(rad),
        )
        if polygon.covers(candidate):
            return (round(candidate.y, 5), round(candidate.x, 5))

    return (round(center.y, 5), round(center.x, 5))
