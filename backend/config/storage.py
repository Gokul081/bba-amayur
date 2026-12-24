"""Cloudinary-backed Django storage while keeping ImageField names stable."""

from __future__ import annotations

import io
import os
from pathlib import PurePosixPath
from urllib.parse import unquote, urlsplit
from urllib.request import urlopen

import cloudinary
import cloudinary.api
import cloudinary.uploader
from django.core.exceptions import ImproperlyConfigured, SuspiciousFileOperation
from django.core.files import File
from django.core.files.storage import Storage
from django.core.files.utils import validate_file_name


class CloudinaryStorageError(Exception):
    """Raised when Cloudinary cannot complete a storage operation."""


class CloudinaryMediaStorage(Storage):
    """Store image bytes remotely but retain their relative Django field names."""

    def _require_configuration(self):
        cloudinary_url = os.getenv("CLOUDINARY_URL", "").strip()
        if not cloudinary_url:
            raise ImproperlyConfigured(
                "CLOUDINARY_URL is required for Cloudinary media storage. "
                "Set it in the production environment; never put it in source code."
            )
        parsed = urlsplit(cloudinary_url)
        if (
            parsed.scheme.lower() != "cloudinary"
            or not parsed.hostname
            or not parsed.username
            or not parsed.password
        ):
            raise ImproperlyConfigured("CLOUDINARY_URL must use cloudinary://<key>:<secret>@<cloud-name>.")
        cloudinary.config(
            cloud_name=parsed.hostname,
            api_key=unquote(parsed.username or ""),
            api_secret=unquote(parsed.password or ""),
            secure=True,
        )
        configuration = cloudinary.config()
        if not configuration.cloud_name:
            raise ImproperlyConfigured("CLOUDINARY_URL must include a Cloudinary cloud name.")
        return configuration

    @staticmethod
    def _normalize_name(name: str) -> str:
        candidate = str(name).replace("\\", "/")
        path = PurePosixPath(candidate)
        if path.is_absolute() or not path.parts or any(part in ("", ".", "..") for part in path.parts):
            raise SuspiciousFileOperation(f"Invalid Cloudinary media path: {name!r}")
        return validate_file_name(path.as_posix(), allow_relative_path=True)

    @classmethod
    def public_id_for_name(cls, name: str) -> str:
        path = PurePosixPath(cls._normalize_name(name))
        return path.with_suffix("").as_posix() if path.suffix else path.as_posix()

    def get_available_name(self, name, max_length=None):
        # A repeated ImageField path represents replacement. New assets are never
        # assigned random names, which also keeps database references resolvable.
        name = self._normalize_name(name)
        if max_length and len(name) > max_length:
            raise SuspiciousFileOperation(f"Cloudinary media path exceeds max_length={max_length}.")
        return name

    def _upload(self, name, source, *, overwrite):
        self._require_configuration()
        public_id = self.public_id_for_name(name)
        try:
            result = cloudinary.uploader.upload(
                source,
                public_id=public_id,
                resource_type="image",
                overwrite=overwrite,
                invalidate=overwrite,
            )
        except Exception as error:
            raise CloudinaryStorageError(f"Cloudinary upload failed for {name!r}.") from error
        if not result or result.get("public_id") != public_id:
            raise CloudinaryStorageError(f"Cloudinary returned an unexpected result for {name!r}.")
        return self._normalize_name(name)

    def _save(self, name, content):
        try:
            if hasattr(content, "seek"):
                content.seek(0)
        except (OSError, ValueError):
            pass
        return self._upload(name, content, overwrite=True)

    def upload_local_file(self, name, local_path, *, overwrite=False):
        """Upload a local media file under its deterministic relative public ID."""
        with open(local_path, "rb") as source:
            return self._upload(name, source, overwrite=overwrite)

    @staticmethod
    def _is_not_found(error):
        return isinstance(error, cloudinary.api.NotFound) or getattr(error, "http_code", None) == 404

    def exists(self, name):
        self._require_configuration()
        public_id = self.public_id_for_name(name)
        try:
            cloudinary.api.resource(public_id, resource_type="image", type="upload")
            return True
        except Exception as error:
            if self._is_not_found(error):
                return False
            raise CloudinaryStorageError(f"Cloudinary lookup failed for {name!r}.") from error

    def delete(self, name):
        self._require_configuration()
        public_id = self.public_id_for_name(name)
        try:
            result = cloudinary.uploader.destroy(public_id, resource_type="image", invalidate=True)
        except Exception as error:
            if self._is_not_found(error):
                return
            raise CloudinaryStorageError(f"Cloudinary deletion failed for {name!r}.") from error
        if result and result.get("result") not in ("ok", "not found"):
            raise CloudinaryStorageError(f"Cloudinary deletion failed for {name!r}: {result.get('result')}.")

    def url(self, name):
        self._require_configuration()
        path = PurePosixPath(self._normalize_name(name))
        options = {"secure": True, "resource_type": "image"}
        if path.suffix:
            options["format"] = path.suffix[1:]
        # The SDK defaults to /v1/ when no upload version is supplied. Database
        # fields store only the stable path, so omit that synthetic version and
        # let Cloudinary resolve the current version after future replacements.
        return cloudinary.CloudinaryImage(self.public_id_for_name(name)).build_url(**options).replace(
            "/upload/v1/", "/upload/", 1
        )

    def size(self, name):
        self._require_configuration()
        try:
            result = cloudinary.api.resource(self.public_id_for_name(name), resource_type="image", type="upload")
        except Exception as error:
            raise CloudinaryStorageError(f"Cloudinary size lookup failed for {name!r}.") from error
        return int(result["bytes"])

    def _open(self, name, mode="rb"):
        if mode not in ("rb", "r"):
            raise ValueError("Cloudinary media supports read-only access.")
        try:
            with urlopen(self.url(name), timeout=30) as response:
                return File(io.BytesIO(response.read()), name=self._normalize_name(name))
        except Exception as error:
            raise CloudinaryStorageError(f"Cloudinary download failed for {name!r}.") from error
