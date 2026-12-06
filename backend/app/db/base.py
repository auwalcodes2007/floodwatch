"""Import Base and all ORM models here so Alembic autogenerate discovers them."""

from app.db.session import Base
from app.models import Admin, Area, Confirmation, Submission

__all__ = ["Base", "Admin", "Area", "Submission", "Confirmation"]
