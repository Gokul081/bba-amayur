"""Local development settings."""
import os

from .base import *  # noqa: F403

DEBUG = os.getenv("DJANGO_DEBUG", "True").lower() == "true"
if not SECRET_KEY:
    SECRET_KEY = "development-only-insecure-key-change-before-deploying"  # noqa: F405
CSRF_TRUSTED_ORIGINS = [  # noqa: F405
    origin.strip()
    for origin in os.getenv(
        "DJANGO_CSRF_TRUSTED_ORIGINS",
        "http://localhost:5173,http://127.0.0.1:5173",
    ).split(",")
    if origin.strip()
]
