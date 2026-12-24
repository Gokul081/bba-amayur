import importlib
import os
import runpy
from io import StringIO
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch

from django.conf import settings
from django.core.exceptions import ImproperlyConfigured
from django.core.files.base import ContentFile
from django.core.management import call_command
from django.test import SimpleTestCase, TestCase, override_settings

from achievements.models import Achievement
from academy.models import AcademySettings
from players.models import Player, PlayerCategory
from tournaments.models import Tournament
from .storage import CloudinaryMediaStorage, CloudinaryStorageError


class CloudinaryMediaStorageTests(SimpleTestCase):
    def setUp(self):
        self.storage = CloudinaryMediaStorage()
        self.cloud_env = {"CLOUDINARY_URL": "cloudinary://test-key:test-secret@test-cloud"}

    def test_upload_preserves_field_path_and_uses_deterministic_public_id(self):
        with patch.dict(os.environ, self.cloud_env), patch("config.storage.cloudinary.uploader.upload") as upload:
            upload.return_value = {"public_id": "players/team/face"}
            saved = self.storage.save("players/team/face.jpg", ContentFile(b"image-bytes"))

        self.assertEqual(saved, "players/team/face.jpg")
        upload.assert_called_once()
        self.assertEqual(upload.call_args.kwargs["public_id"], "players/team/face")
        self.assertTrue(upload.call_args.kwargs["overwrite"])
        self.assertEqual(upload.call_args.kwargs["resource_type"], "image")

    def test_url_is_secure_and_keeps_relative_folder_path(self):
        with patch.dict(os.environ, self.cloud_env):
            url = self.storage.url("academy/hero/main.png")
        self.assertEqual(
            url,
            "https://res.cloudinary.com/test-cloud/image/upload/academy/hero/main.png",
        )

    def test_replacement_reuses_the_deterministic_public_id(self):
        with patch.dict(os.environ, self.cloud_env), patch("config.storage.cloudinary.uploader.upload") as upload:
            upload.return_value = {"public_id": "players/athlete"}
            first = self.storage.save("players/athlete.webp", ContentFile(b"first"))
            second = self.storage.save("players/athlete.webp", ContentFile(b"replacement"))
        self.assertEqual(first, second)
        self.assertEqual(upload.call_count, 2)
        self.assertTrue(all(call.kwargs["overwrite"] for call in upload.call_args_list))

    def test_delete_calls_cloudinary_with_invalidation(self):
        with patch.dict(os.environ, self.cloud_env), patch("config.storage.cloudinary.uploader.destroy") as destroy:
            destroy.return_value = {"result": "ok"}
            self.storage.delete("tournaments/final.png")
        destroy.assert_called_once_with("tournaments/final", resource_type="image", invalidate=True)

    def test_missing_credentials_fail_clearly(self):
        with patch.dict(os.environ, {"CLOUDINARY_URL": ""}, clear=False):
            with self.assertRaisesMessage(ImproperlyConfigured, "CLOUDINARY_URL is required"):
                self.storage.url("players/face.jpg")

    def test_upload_failure_is_reported_as_storage_error(self):
        with patch.dict(os.environ, self.cloud_env), patch(
            "config.storage.cloudinary.uploader.upload", side_effect=RuntimeError("provider unavailable")
        ):
            with self.assertRaisesMessage(CloudinaryStorageError, "Cloudinary upload failed"):
                self.storage.save("players/face.jpg", ContentFile(b"image-bytes"))

    def test_development_keeps_filesystem_storage_and_local_media_root(self):
        self.assertEqual(settings.STORAGES["default"]["BACKEND"], "django.core.files.storage.FileSystemStorage")
        self.assertEqual(settings.MEDIA_ROOT, settings.BASE_DIR / "media")

    def test_production_selects_cloudinary_and_keeps_whitenoise_static_storage(self):
        environ = {
            "DJANGO_SECRET_KEY": "x" * 64,
            "DATABASE_URL": "postgresql://user:pass@localhost:5432/bba_test",
            "DJANGO_ALLOWED_HOSTS": "api.example.com",
            "DJANGO_CORS_ALLOWED_ORIGINS": "https://academy.pages.dev",
            "DJANGO_CSRF_TRUSTED_ORIGINS": "https://academy.pages.dev",
            "CLOUDINARY_URL": "cloudinary://test-key:test-secret@test-cloud",
            "DJANGO_SECURE_SSL_REDIRECT": "False",
        }
        with patch.dict(os.environ, environ, clear=True):
            importlib.reload(importlib.import_module("config.settings.base"))
            production = runpy.run_module("config.settings.production", run_name="cloudinary_production_settings_test")
        self.assertEqual(production["STORAGES"]["default"]["BACKEND"], "config.storage.CloudinaryMediaStorage")
        self.assertEqual(
            production["STORAGES"]["staticfiles"]["BACKEND"],
            "whitenoise.storage.CompressedManifestStaticFilesStorage",
        )

    def test_production_cloudinary_requirement_does_not_change_development_configuration(self):
        self.assertEqual(settings.STORAGES["default"]["BACKEND"], "django.core.files.storage.FileSystemStorage")
        self.assertEqual(settings.MEDIA_ROOT, settings.BASE_DIR / "media")

    def test_production_fails_when_cloudinary_credentials_are_missing(self):
        environ = {
            "DJANGO_SECRET_KEY": "x" * 64,
            "DATABASE_URL": "postgresql://user:pass@localhost:5432/bba_test",
            "DJANGO_ALLOWED_HOSTS": "api.example.com",
            "DJANGO_CORS_ALLOWED_ORIGINS": "https://academy.pages.dev",
            "DJANGO_CSRF_TRUSTED_ORIGINS": "https://academy.pages.dev",
            "CLOUDINARY_URL": "",
        }
        with patch.dict(os.environ, environ, clear=True):
            importlib.reload(importlib.import_module("config.settings.base"))
            with self.assertRaisesMessage(RuntimeError, "CLOUDINARY_URL must be set"):
                runpy.run_module("config.settings.production", run_name="cloudinary_production_settings_missing_test")


class LocalMediaMigrationCommandTests(TestCase):
    def setUp(self):
        category = PlayerCategory.objects.create(name="Media migration")
        self.player = Player.objects.create(full_name="Media migration player", category=category, profile_image="players/profile.png")
        Achievement.objects.create(player=self.player, event_name="Media event", image="achievements/award.png")
        Tournament.objects.create(name="Media tournament", poster="tournaments/poster.png")
        AcademySettings.objects.create(hero_image="academy/hero/hero.png")
        self.names = {
            "players/profile.png",
            "achievements/award.png",
            "tournaments/poster.png",
            "academy/hero/hero.png",
        }

    @staticmethod
    def create_media_files(media_root, names):
        for name in names:
            path = Path(media_root, *name.split("/"))
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_bytes(b"mock image bytes")

    def test_dry_run_lists_only_database_referenced_assets_and_never_uploads(self):
        with TemporaryDirectory() as media_root:
            self.create_media_files(media_root, self.names)
            output = StringIO()
            with override_settings(MEDIA_ROOT=media_root), patch(
                "config.storage.cloudinary.uploader.upload"
            ) as upload:
                call_command("migrate_local_media_to_cloudinary", stdout=output)
            self.assertIn("would_upload=4", output.getvalue())
            upload.assert_not_called()

    def test_execute_uploads_referenced_files_without_overwrite(self):
        with TemporaryDirectory() as media_root:
            self.create_media_files(media_root, self.names)
            output = StringIO()
            with override_settings(MEDIA_ROOT=media_root), patch.object(
                CloudinaryMediaStorage, "_require_configuration"
            ), patch.object(CloudinaryMediaStorage, "exists", return_value=False), patch.object(
                CloudinaryMediaStorage, "upload_local_file", return_value="uploaded"
            ) as upload:
                call_command("migrate_local_media_to_cloudinary", "--execute", stdout=output)
            self.assertEqual(upload.call_count, 4)
            self.assertEqual({call.args[0] for call in upload.call_args_list}, self.names)
            self.assertTrue(all(call.kwargs == {"overwrite": False} for call in upload.call_args_list))
            self.assertIn("uploaded=4, skipped=0, missing=0, failed=0", output.getvalue())

    def test_execute_skips_existing_assets_and_reports_missing_files(self):
        names = sorted(self.names)
        with TemporaryDirectory() as media_root:
            self.create_media_files(media_root, names[:-1])
            output = StringIO()
            existing = {names[0]}
            with override_settings(MEDIA_ROOT=media_root), patch.object(
                CloudinaryMediaStorage, "_require_configuration"
            ), patch.object(
                CloudinaryMediaStorage, "exists", side_effect=lambda name: name in existing
            ), patch.object(CloudinaryMediaStorage, "upload_local_file", return_value="uploaded") as upload:
                call_command("migrate_local_media_to_cloudinary", "--execute", stdout=output, stderr=StringIO())
            self.assertEqual(upload.call_count, 2)
            self.assertIn("skipped=1, missing=1", output.getvalue())
