from datetime import datetime
from enum import StrEnum
from typing import TYPE_CHECKING, Any

from sqlalchemy import DateTime, Enum as SAEnum, Integer, JSON, String
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.session import Base

if TYPE_CHECKING:
    from app.models.submission import Submission


class PriorityLevel(StrEnum):
    """Allowed LGA priority tiers computed strictly from report_count (FR-09)."""

    LOW = "low"
    MEDIUM = "medium"
    HIGH = "high"


class Area(Base):
    """Abuja FCT Area Council (LGA) grouping flood reports and priority status."""

    __tablename__ = "areas"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    name: Mapped[str] = mapped_column(String(120), unique=True, index=True, nullable=False)
    boundary: Mapped[dict[str, Any]] = mapped_column(
        JSON().with_variant(JSONB(), "postgresql"),
        nullable=False,
    )
    report_count: Mapped[int] = mapped_column(Integer, default=0, server_default="0", nullable=False)
    priority_level: Mapped[PriorityLevel] = mapped_column(
        SAEnum(
            PriorityLevel,
            name="priority_level_enum",
            values_callable=lambda enum_cls: [member.value for member in enum_cls],
        ),
        default=PriorityLevel.LOW,
        server_default=PriorityLevel.LOW.value,
        nullable=False,
    )
    cleared_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    submissions: Mapped[list["Submission"]] = relationship(
        "Submission",
        back_populates="area",
    )

    def update_priority(self, medium_threshold: int = 3, high_threshold: int = 7) -> PriorityLevel:
        """Recalculate priority_level solely from report_count using configurable thresholds."""
        if self.report_count >= high_threshold:
            self.priority_level = PriorityLevel.HIGH
        elif self.report_count >= medium_threshold:
            self.priority_level = PriorityLevel.MEDIUM
        else:
            self.priority_level = PriorityLevel.LOW
        return self.priority_level
