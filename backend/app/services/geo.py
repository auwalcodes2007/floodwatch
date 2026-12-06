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
