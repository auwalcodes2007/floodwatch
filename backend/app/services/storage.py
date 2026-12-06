from dataclasses import dataclass
import io

import cloudinary.uploader

from app.core.config import Settings

ALLOWED_IMAGE_TYPES = {"image/jpeg", "image/jpg", "image/png", "image/webp"}


class StorageConfigError(RuntimeError):
    """Raised when Cloudinary credentials are missing from environment config."""


class InvalidImageError(ValueError):
    """Raised when the uploaded file is empty, oversized, or not a valid image."""


class StorageUploadError(RuntimeError):
    """Raised when uploading the photo to Cloudinary fails."""


@dataclass(frozen=True)
class UploadedPhoto:
    """Result returned by Cloudinary after a successful image upload."""

    url: str
    public_id: str


def _has_valid_image_signature(data: bytes) -> bool:
    """Verify magic bytes so arbitrary payloads cannot spoof an image MIME type."""
    if data.startswith(b"\xff\xd8\xff"):  # JPEG
        return True
    if data.startswith(b"\x89PNG\r\n\x1a\n"):  # PNG
        return True
    if len(data) >= 12 and data[:4] == b"RIFF" and data[8:12] == b"WEBP":  # WebP
        return True
    return False


def validate_image_bytes(data: bytes, content_type: str | None, max_bytes: int) -> None:
    """Ensure the captured photo is a non-empty, size-bounded image."""
    if not data:
        raise InvalidImageError("Captured photo is empty.")
    if len(data) > max_bytes:
        max_mb = max_bytes / (1024 * 1024)
        raise InvalidImageError(f"Captured photo exceeds the {max_mb:.0f} MB limit.")
    if content_type and content_type.lower() not in ALLOWED_IMAGE_TYPES:
        raise InvalidImageError("Photo must be a JPEG, PNG, or WebP image.")
    if not _has_valid_image_signature(data):
        raise InvalidImageError("Uploaded file does not appear to be a valid image.")


def _ensure_cloudinary_configured(settings: Settings) -> None:
    if not (
        settings.CLOUDINARY_CLOUD_NAME
        and settings.CLOUDINARY_API_KEY
        and settings.CLOUDINARY_API_SECRET
    ):
        raise StorageConfigError(
            "Cloudinary credentials are not configured on the server."
        )


def upload_flood_photo(data: bytes, settings: Settings) -> UploadedPhoto:
    """Upload a live-captured flood photo to Cloudinary and return its secure URL."""
    _ensure_cloudinary_configured(settings)

    try:
        result = cloudinary.uploader.upload(
            io.BytesIO(data),
            cloud_name=settings.CLOUDINARY_CLOUD_NAME,
            api_key=settings.CLOUDINARY_API_KEY,
            api_secret=settings.CLOUDINARY_API_SECRET,
            folder=settings.CLOUDINARY_FOLDER,
            resource_type="image",
            format="jpg",
        )
    except Exception as exc:  # noqa: BLE001 - wrap SDK/network errors uniformly
        raise StorageUploadError("Failed to upload photo to Cloudinary.") from exc

    secure_url = result.get("secure_url")
    public_id = result.get("public_id")
    if not secure_url or not public_id:
        raise StorageUploadError("Cloudinary did not return a valid photo URL.")

    return UploadedPhoto(url=secure_url, public_id=public_id)


def delete_flood_photo(public_id: str, settings: Settings) -> None:
    """Best-effort cleanup if database persistence fails after Cloudinary upload."""
    if not public_id:
        return
    try:
        _ensure_cloudinary_configured(settings)
        cloudinary.uploader.destroy(
            public_id,
            cloud_name=settings.CLOUDINARY_CLOUD_NAME,
            api_key=settings.CLOUDINARY_API_KEY,
            api_secret=settings.CLOUDINARY_API_SECRET,
            resource_type="image",
            invalidate=True,
        )
    except Exception:  # noqa: BLE001 - cleanup failure must not mask the primary DB error
        pass
