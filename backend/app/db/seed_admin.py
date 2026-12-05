"""Idempotent seed script for the single MVP Admin account (FR-01)."""

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.security import hash_password
from app.db.session import SessionLocal
from app.models.admin import Admin


def seed_admin(db: Session, email: str, password: str) -> bool:
    """Create the Admin record or update its password hash; returns True if created."""
    normalized_email = email.strip().lower()
    if not normalized_email or not password:
        raise ValueError("Both email and password must be non-empty.")

    password_hash = hash_password(password)
    existing = db.scalar(select(Admin).where(Admin.email == normalized_email))

    if existing is None:
        db.add(Admin(email=normalized_email, password_hash=password_hash))
        created = True
    else:
        existing.password_hash = password_hash
        created = False

    db.commit()
    return created


def main() -> None:
    settings = get_settings()
    if not settings.ADMIN_EMAIL.strip() or not settings.ADMIN_PASSWORD:
        raise SystemExit(
            "ADMIN_EMAIL and ADMIN_PASSWORD must be set in .env or environment variables."
        )

    with SessionLocal() as db:
        created = seed_admin(db, settings.ADMIN_EMAIL, settings.ADMIN_PASSWORD)
        action = "Created" if created else "Updated"
        print(f"{action} admin account for {settings.ADMIN_EMAIL.strip().lower()}.")


if __name__ == "__main__":
    main()
