"""Reusable upload checks (no model/view imports, so any app can use it without import cycles)."""
from rest_framework import serializers

MAX_IMAGE_BYTES = 5 * 1024 * 1024
ALLOWED_IMAGE_TYPES = {"image/jpeg", "image/png", "image/webp"}


def validate_image_file(value, max_bytes=None):
    """Size + format limits. ImageField has already proven (via Pillow) that the bytes are an
    image; here we also restrict WHICH formats we host and how big they may be, because
    every upload is storage cost and an attack surface (huge files, SVG with scripts, ...)."""
    max_bytes = max_bytes or MAX_IMAGE_BYTES        # read at call time, so it can be tuned/tested
    if value.size > max_bytes:
        raise serializers.ValidationError(f"Image must be {max(1, max_bytes // (1024 * 1024))} MB or smaller.")
    if getattr(value, "content_type", None) not in ALLOWED_IMAGE_TYPES:
        raise serializers.ValidationError("Use a JPEG, PNG or WebP image.")
    return value
