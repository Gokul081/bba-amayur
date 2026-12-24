"""Shared validation for uploaded academy images."""
import warnings

from django.core.exceptions import ValidationError
from PIL import Image, UnidentifiedImageError

MAX_IMAGE_SIZE = 5 * 1024 * 1024
ALLOWED_IMAGE_FORMATS = {"JPEG", "PNG", "WEBP"}


def validate_academy_image(upload):
    """Allow valid JPEG, PNG and WebP files up to 5 MiB."""
    if upload.size > MAX_IMAGE_SIZE:
        raise ValidationError("Image must be 5 MB or smaller.")

    try:
        upload.seek(0)
        with warnings.catch_warnings():
            warnings.simplefilter("error", Image.DecompressionBombWarning)
            with Image.open(upload) as image:
                image_format = image.format
                image.verify()
    except (UnidentifiedImageError, OSError, ValueError, Image.DecompressionBombError, Image.DecompressionBombWarning):
        raise ValidationError("Upload a valid JPEG, PNG or WebP image.") from None
    finally:
        upload.seek(0)

    if image_format not in ALLOWED_IMAGE_FORMATS:
        raise ValidationError("Upload a JPEG, PNG or WebP image.")


def unique_slug(instance, source, field_name="slug"):
    """Fill a blank slug with a stable, unique slug; the DB constraint is final."""
    from django.utils.text import slugify

    if getattr(instance, field_name):
        return
    base = slugify(source) or instance.__class__.__name__.lower()
    candidate = base
    index = 2
    queryset = instance.__class__._default_manager.all()
    if instance.pk:
        queryset = queryset.exclude(pk=instance.pk)
    while queryset.filter(**{field_name: candidate}).exists():
        candidate = f"{base}-{index}"
        index += 1
    setattr(instance, field_name, candidate)
