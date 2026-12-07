from functools import lru_cache
import json
from pathlib import Path
from typing import Annotated

from pydantic import field_validator
from pydantic_settings import BaseSettings, NoDecode, SettingsConfigDict

BACKEND_ENV_FILE = Path(__file__).resolve().parents[2] / ".env"


class Settings(BaseSettings):
    """Typed application settings loaded from environment variables or .env."""

    APP_NAME: str = "FloodWatch API"
    API_V1_PREFIX: str = "/api/v1"
    DATABASE_URL: str = "postgresql+psycopg://postgres:postgres@localhost:5432/floodwatch"
    CORS_ORIGINS: Annotated[list[str], NoDecode] = [
        "http://localhost:5173",
        "http://127.0.0.1:5173",
    ]

    # Configurable LGA priority thresholds (FR-09)
    MEDIUM_PRIORITY_THRESHOLD: int = 3
    HIGH_PRIORITY_THRESHOLD: int = 7

    # Admin JWT authentication and seed settings (FR-01, FR-02)
    JWT_SECRET_KEY: str = "dev-only-change-me-in-production"
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 720
    ADMIN_EMAIL: str = ""
    ADMIN_PASSWORD: str = ""

    # Cloudinary external photo storage (FR-03, NFR)
    CLOUDINARY_CLOUD_NAME: str = ""
    CLOUDINARY_API_KEY: str = ""
    CLOUDINARY_API_SECRET: str = ""
    CLOUDINARY_FOLDER: str = "floodwatch/submissions"
    MAX_UPLOAD_BYTES: int = 5 * 1024 * 1024

    # Anti-abuse submission rate limits per device_id / IP (FR-10, NFR)
    SUBMISSION_RATE_LIMIT_MAX: int = 5
    SUBMISSION_RATE_LIMIT_WINDOW_SECONDS: int = 900

    model_config = SettingsConfigDict(
        env_file=BACKEND_ENV_FILE,
        env_file_encoding="utf-8",
        extra="ignore",
    )

    @field_validator("DATABASE_URL", mode="before")
    @classmethod
    def normalize_database_url(cls, value: str) -> str:
        """Ensure Neon/Supabase postgres:// or postgresql:// URLs use psycopg v3."""
        if isinstance(value, str):
            if value.startswith("postgres://"):
                return "postgresql+psycopg://" + value[len("postgres://") :]
            if value.startswith("postgresql://"):
                return "postgresql+psycopg://" + value[len("postgresql://") :]
        return value

    @field_validator("CORS_ORIGINS", mode="before")
    @classmethod
    def parse_cors_origins(cls, value: str | list[str]) -> list[str]:
        if isinstance(value, str):
            stripped = value.strip()
            if stripped.startswith("["):
                return [str(origin).strip() for origin in json.loads(stripped) if str(origin).strip()]
            return [origin.strip() for origin in stripped.split(",") if origin.strip()]
        return value


@lru_cache
def get_settings() -> Settings:
    """Return cached Settings instance so .env is parsed once per process."""
    return Settings()
