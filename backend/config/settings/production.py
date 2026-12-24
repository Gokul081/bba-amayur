"""Production settings with fail-fast secret and HTTPS protections."""
import os
from urllib.parse import urlsplit

from .base import *  # noqa: F403

DEBUG = False
if len(SECRET_KEY) < 50 or any(marker in SECRET_KEY.lower() for marker in ("replace-with", "change-me", "development-only")):  # noqa: F405
    raise RuntimeError("DJANGO_SECRET_KEY must be a unique random value of at least 50 characters in production")

database_url = os.getenv("DATABASE_URL", "").strip()
if not database_url:
    raise RuntimeError("DATABASE_URL must point to a PostgreSQL database in production")
if not database_url.startswith(("postgres://", "postgresql://")):
    raise RuntimeError("DATABASE_URL must use PostgreSQL in production; SQLite is development-only")

cloudinary_url = os.getenv("CLOUDINARY_URL", "").strip()
cloudinary_credentials = urlsplit(cloudinary_url) if cloudinary_url else None
if not cloudinary_credentials or (
    cloudinary_credentials.scheme.lower() != "cloudinary"
    or not cloudinary_credentials.hostname
    or not cloudinary_credentials.username
    or not cloudinary_credentials.password
):
    raise RuntimeError("CLOUDINARY_URL must be set in the production environment for media storage")

allowed_hosts = [host.strip() for host in os.getenv("DJANGO_ALLOWED_HOSTS", "").split(",") if host.strip()]
if not allowed_hosts or "*" in allowed_hosts:
    raise RuntimeError("Set DJANGO_ALLOWED_HOSTS to explicit production hostnames")
ALLOWED_HOSTS = allowed_hosts  # noqa: F405

cors_origins = [origin.strip() for origin in os.getenv("DJANGO_CORS_ALLOWED_ORIGINS", "").split(",") if origin.strip()]
csrf_origins = [origin.strip() for origin in os.getenv("DJANGO_CSRF_TRUSTED_ORIGINS", "").split(",") if origin.strip()]
if not cors_origins or not csrf_origins:
    raise RuntimeError("Set DJANGO_CORS_ALLOWED_ORIGINS and DJANGO_CSRF_TRUSTED_ORIGINS for the deployed frontend")
if any(not origin.startswith("https://") for origin in cors_origins + csrf_origins):
    raise RuntimeError("Production CORS and CSRF trusted origins must use HTTPS")
CORS_ALLOWED_ORIGINS = cors_origins  # noqa: F405
CSRF_TRUSTED_ORIGINS = csrf_origins  # noqa: F405

MIDDLEWARE.insert(1, "whitenoise.middleware.WhiteNoiseMiddleware")  # noqa: F405
STORAGES["default"] = {"BACKEND": "config.storage.CloudinaryMediaStorage"}  # noqa: F405
STORAGES["staticfiles"] = {"BACKEND": "whitenoise.storage.CompressedManifestStaticFilesStorage"}  # noqa: F405
SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")
SECURE_SSL_REDIRECT = os.getenv("DJANGO_SECURE_SSL_REDIRECT", "True").lower() == "true"
SESSION_COOKIE_SECURE = True
SESSION_COOKIE_SAMESITE = "None"
CSRF_COOKIE_SECURE = True
CSRF_COOKIE_SAMESITE = "None"
CSRF_COOKIE_HTTPONLY = True
SECURE_CONTENT_TYPE_NOSNIFF = True
SECURE_REFERRER_POLICY = "strict-origin-when-cross-origin"
X_FRAME_OPTIONS = "DENY"
SECURE_HSTS_SECONDS = int(os.getenv("DJANGO_SECURE_HSTS_SECONDS", "31536000"))
SECURE_HSTS_INCLUDE_SUBDOMAINS = os.getenv("DJANGO_SECURE_HSTS_INCLUDE_SUBDOMAINS", "False").lower() == "true"
SECURE_HSTS_PRELOAD = os.getenv("DJANGO_SECURE_HSTS_PRELOAD", "False").lower() == "true"
