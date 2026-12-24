from pathlib import Path, PurePosixPath

from django.conf import settings
from django.core.management.base import BaseCommand, CommandError

from achievements.models import Achievement
from academy.models import AcademySettings
from config.storage import CloudinaryMediaStorage
from players.models import Player
from tournaments.models import Tournament


class Command(BaseCommand):
    help = "Copy database-referenced local images to Cloudinary without deleting local media."

    def add_arguments(self, parser):
        mode = parser.add_mutually_exclusive_group()
        mode.add_argument("--dry-run", action="store_true", help="List local assets that would be uploaded (default).")
        mode.add_argument("--execute", action="store_true", help="Upload eligible assets to Cloudinary.")

    @staticmethod
    def referenced_names():
        references = (
            (Player, "profile_image"),
            (Achievement, "image"),
            (Tournament, "poster"),
            (AcademySettings, "hero_image"),
        )
        names = set()
        for model, field_name in references:
            for value in model.objects.exclude(**{f"{field_name}__exact": ""}).values_list(field_name, flat=True):
                if value:
                    names.add(str(value))
        return sorted(names)

    @staticmethod
    def local_path(name):
        relative = PurePosixPath(CloudinaryMediaStorage._normalize_name(name))
        root = Path(settings.MEDIA_ROOT).resolve()
        path = root.joinpath(*relative.parts).resolve()
        if path != root and root not in path.parents:
            raise ValueError("resolved media path is outside MEDIA_ROOT")
        return path

    def handle(self, *args, **options):
        execute = options["execute"]
        storage = CloudinaryMediaStorage()
        if execute:
            try:
                storage._require_configuration()
            except Exception as error:
                raise CommandError(str(error)) from error

        uploaded = skipped = missing = failed = planned = 0
        names = self.referenced_names()
        if not names:
            self.stdout.write("No database-referenced image files were found.")

        for name in names:
            try:
                local_path = self.local_path(name)
            except Exception as error:
                failed += 1
                self.stderr.write(self.style.ERROR(f"Invalid media reference {name!r}: {error}"))
                continue

            if execute:
                try:
                    if storage.exists(name):
                        skipped += 1
                        self.stdout.write(f"SKIP already in Cloudinary: {name}")
                        continue
                except Exception as error:
                    failed += 1
                    self.stderr.write(self.style.ERROR(f"Cloudinary check failed for {name}: {error}"))
                    continue

            if not local_path.is_file():
                missing += 1
                self.stderr.write(self.style.WARNING(f"MISSING local media file: {name}"))
                continue

            if not execute:
                planned += 1
                self.stdout.write(f"WOULD UPLOAD: {name}")
                continue

            try:
                storage.upload_local_file(name, local_path, overwrite=False)
                uploaded += 1
                self.stdout.write(self.style.SUCCESS(f"UPLOADED: {name}"))
            except Exception as error:
                failed += 1
                self.stderr.write(self.style.ERROR(f"UPLOAD FAILED for {name}: {error}"))

        self.stdout.write("")
        if execute:
            self.stdout.write(
                f"Summary: uploaded={uploaded}, skipped={skipped}, missing={missing}, failed={failed}. "
                "Local media files were not deleted."
            )
        else:
            self.stdout.write(
                f"Dry-run summary: would_upload={planned}, missing={missing}, failed={failed}. "
                "Run with --execute to upload; local media files will not be deleted."
            )
