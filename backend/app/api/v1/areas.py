from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.models.area import Area
from app.schemas.area import AreaOut

router = APIRouter(prefix="/areas", tags=["areas"])


@router.get("", response_model=list[AreaOut], summary="List Abuja Area Councils (LGAs)")
def list_areas(db: Session = Depends(get_db)) -> list[Area]:
    """Return all Abuja FCT Area Councils with their GeoJSON boundaries and active counts."""
    return list(db.scalars(select(Area).order_by(Area.name)).all())
