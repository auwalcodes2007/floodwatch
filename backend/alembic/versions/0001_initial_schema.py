"""Initial FloodWatch Sprint 1 schema (Admin, Area, Submission, Confirmation).

Revision ID: 0001_initial_schema
Revises:
Create Date: 2026-12-05 23:59:00
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision: str = "0001_initial_schema"
down_revision: Union[str, Sequence[str], None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "admins",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("email", sa.String(length=255), nullable=False),
        sa.Column("password_hash", sa.String(length=255), nullable=False),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(op.f("ix_admins_email"), "admins", ["email"], unique=True)
    op.create_index(op.f("ix_admins_id"), "admins", ["id"], unique=False)

    op.create_table(
        "areas",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("name", sa.String(length=120), nullable=False),
        sa.Column(
            "boundary",
            sa.JSON().with_variant(postgresql.JSONB(astext_type=sa.Text()), "postgresql"),
            nullable=False,
        ),
        sa.Column("report_count", sa.Integer(), server_default="0", nullable=False),
        sa.Column(
            "priority_level",
            sa.Enum("low", "medium", "high", name="priority_level_enum"),
            server_default="low",
            nullable=False,
        ),
        sa.Column("cleared_at", sa.DateTime(timezone=True), nullable=True),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(op.f("ix_areas_id"), "areas", ["id"], unique=False)
    op.create_index(op.f("ix_areas_name"), "areas", ["name"], unique=True)

    op.create_table(
        "submissions",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("area_id", sa.Integer(), nullable=False),
        sa.Column("photo_url", sa.String(length=512), nullable=False),
        sa.Column("description", sa.Text(), nullable=False),
        sa.Column("latitude", sa.Float(), nullable=False),
        sa.Column("longitude", sa.Float(), nullable=False),
        sa.Column("hide_location", sa.Boolean(), server_default=sa.text("false"), nullable=False),
        sa.Column("device_id", sa.String(length=128), nullable=False),
        sa.Column("is_removed", sa.Boolean(), server_default=sa.text("false"), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.ForeignKeyConstraint(["area_id"], ["areas.id"], ondelete="RESTRICT"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(op.f("ix_submissions_area_id"), "submissions", ["area_id"], unique=False)
    op.create_index(op.f("ix_submissions_device_id"), "submissions", ["device_id"], unique=False)
    op.create_index(op.f("ix_submissions_id"), "submissions", ["id"], unique=False)

    op.create_table(
        "confirmations",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("submission_id", sa.Integer(), nullable=False),
        sa.Column("device_id", sa.String(length=128), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.ForeignKeyConstraint(["submission_id"], ["submissions.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint(
            "submission_id",
            "device_id",
            name="uq_confirmation_submission_device",
        ),
    )
    op.create_index(op.f("ix_confirmations_id"), "confirmations", ["id"], unique=False)
    op.create_index(
        op.f("ix_confirmations_submission_id"),
        "confirmations",
        ["submission_id"],
        unique=False,
    )


def downgrade() -> None:
    op.drop_index(op.f("ix_confirmations_submission_id"), table_name="confirmations")
    op.drop_index(op.f("ix_confirmations_id"), table_name="confirmations")
    op.drop_table("confirmations")

    op.drop_index(op.f("ix_submissions_id"), table_name="submissions")
    op.drop_index(op.f("ix_submissions_device_id"), table_name="submissions")
    op.drop_index(op.f("ix_submissions_area_id"), table_name="submissions")
    op.drop_table("submissions")

    op.drop_index(op.f("ix_areas_name"), table_name="areas")
    op.drop_index(op.f("ix_areas_id"), table_name="areas")
    op.drop_table("areas")
    sa.Enum("low", "medium", "high", name="priority_level_enum").drop(op.get_bind(), checkfirst=True)

    op.drop_index(op.f("ix_admins_id"), table_name="admins")
    op.drop_index(op.f("ix_admins_email"), table_name="admins")
    op.drop_table("admins")
