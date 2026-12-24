from io import BytesIO

from django.core.exceptions import ValidationError
from django.core.files.uploadedfile import SimpleUploadedFile
from django.db.models import ProtectedError
from django.core.management import call_command
from django.core.management.base import CommandError
from django.test import TestCase
from PIL import Image

from .models import Player, PlayerCategory


def png_upload(name="court.png"):
    data = BytesIO()
    Image.new("RGB", (12, 12), "orange").save(data, format="PNG")
    return SimpleUploadedFile(name, data.getvalue(), content_type="image/png")


class PlayerCategoryTests(TestCase):
    def test_seed_is_idempotent_orders_seven_categories_and_preserves_player_links(self):
        legacy_top = PlayerCategory.objects.create(name="D+")
        linked_player = Player.objects.create(full_name="Linked Player", category=legacy_top)

        call_command("seed_player_categories", verbosity=0)
        first_rows = list(PlayerCategory.objects.order_by("sort_order"))
        self.assertEqual([category.name for category in first_rows], ["D+", "D", "P+", "P", "B+", "B", "G"])
        self.assertEqual([category.slug for category in first_rows], ["d-plus", "d", "p-plus", "p", "b-plus", "b", "g"])
        self.assertEqual([category.sort_order for category in first_rows], list(range(1, 8)))
        self.assertTrue(all(category.is_active for category in first_rows))
        self.assertEqual(linked_player.category_id, legacy_top.pk)

        call_command("seed_player_categories", verbosity=0)
        self.assertEqual(PlayerCategory.objects.count(), 7)
        self.assertEqual(PlayerCategory.objects.get(name="D+").pk, legacy_top.pk)
        self.assertEqual(Player.objects.get(pk=linked_player.pk).category_id, legacy_top.pk)

    def test_seed_refuses_to_delete_an_extra_category_that_has_players(self):
        legacy = PlayerCategory.objects.create(name="Legacy")
        player = Player.objects.create(full_name="Legacy player", category=legacy)
        with self.assertRaises(CommandError):
            call_command("seed_player_categories", verbosity=0)
        self.assertEqual(Player.objects.get(pk=player.pk).category_id, legacy.pk)
        self.assertEqual(PlayerCategory.objects.count(), 1)

    def test_category_creation_and_slug_generation(self):
        category = PlayerCategory.objects.create(name="Under 15")
        self.assertEqual(category.slug, "under-15")

    def test_category_name_is_unique(self):
        PlayerCategory.objects.create(name="Junior")
        duplicate = PlayerCategory(name="Junior")
        with self.assertRaises(ValidationError):
            duplicate.full_clean()

    def test_duplicate_generated_slug_gets_unique_suffix(self):
        first = PlayerCategory.objects.create(name="Under 15")
        second = PlayerCategory.objects.create(name="Under 15!")
        self.assertNotEqual(first.slug, second.slug)

    def test_category_with_players_cannot_be_deleted(self):
        category = PlayerCategory.objects.create(name="Senior")
        Player.objects.create(full_name="Test Player", category=category)
        with self.assertRaises(ProtectedError):
            category.delete()


class PlayerTests(TestCase):
    def setUp(self):
        self.category = PlayerCategory.objects.create(name="Open")

    def test_player_creation_category_slug_and_publication(self):
        player = Player.objects.create(full_name="A. Example", category=self.category, is_published=True)
        self.assertEqual(player.category, self.category)
        self.assertEqual(player.slug, "a-example")
        self.assertTrue(player.is_published)

    def test_player_name_must_not_be_blank(self):
        player = Player(full_name="  ", category=self.category)
        with self.assertRaises(ValidationError):
            player.full_clean()

    def test_valid_png_image_is_accepted(self):
        player = Player(full_name="Image Player", category=self.category, profile_image=png_upload())
        player.full_clean()

    def test_invalid_image_is_rejected(self):
        player = Player(
            full_name="Image Player",
            category=self.category,
            profile_image=SimpleUploadedFile("not-image.png", b"not an image", content_type="image/png"),
        )
        with self.assertRaises(ValidationError) as error:
            player.full_clean()
        self.assertIn("profile_image", error.exception.message_dict)

    def test_image_over_five_megabytes_is_rejected(self):
        payload = b"0" * (5 * 1024 * 1024 + 1)
        player = Player(
            full_name="Image Player",
            category=self.category,
            profile_image=SimpleUploadedFile("large.png", payload, content_type="image/png"),
        )
        with self.assertRaises(ValidationError) as error:
            player.full_clean()
        self.assertIn("5 MB or smaller", str(error.exception))
