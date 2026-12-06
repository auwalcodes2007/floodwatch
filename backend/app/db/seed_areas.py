"""Idempotent seed script for Abuja FCT's 6 Area Councils (LGAs)."""

import json
from pathlib import Path

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.db.session import SessionLocal
from app.models.area import Area

GEOJSON_PATH = Path(__file__).resolve().parent / "data" / "abuja_lgas.geojson"


def seed_abuja_areas(db: Session) -> int:
    """Insert or update Abuja's 6 Area Councils from abuja_lgas.geojson."""
    payload = json.loads(GEOJSON_PATH.read_text(encoding="utf-8"))
    features = payload.get("features", [])
    upserted = 0

    for feature in features:
        name = feature["properties"]["name"]
        geometry = feature["geometry"]

        existing = db.scalar(select(Area).where(Area.name == name))
        if existing is None:
            db.add(Area(name=name, boundary=geometry))
        else:
            existing.boundary = geometry
        upserted += 1

    db.commit()
    return upserted


def main() -> None:
    with SessionLocal() as db:
        count = seed_abuja_areas(db)
        print(f"Seeded {count} Abuja Area Councils.")


if __name__ == "__main__":
    main()
