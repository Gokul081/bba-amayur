from io import BytesIO

from django.core.exceptions import ValidationError
from django.core.files.uploadedfile import SimpleUploadedFile
from django.db.models import ProtectedError
from django.core.management import call_command
from django.core.management.base import CommandError
from django.db import connection
from django.db.migrations.executor import MigrationExecutor
from django.test import TestCase, TransactionTestCase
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
        player = Player.objects.create(full_name="A. Example", category=self.category)
        self.assertEqual(player.category, self.category)
        self.assertEqual(player.slug, "a-example")
        self.assertTrue(player.is_published)

    def test_new_player_categories_are_active_by_default(self):
        self.assertTrue(self.category.is_active)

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


class PublishingDataMigrationTests(TransactionTestCase):
    migrate_from = [
        ("players", "0002_alter_player_options"),
        ("achievements", "0003_alter_achievement_player"),
        ("tournaments", "0002_alter_tournament_options_alter_tournament_end_date_and_more"),
    ]
    migrate_to = [
        ("players", "0003_alter_player_is_published"),
        ("achievements", "0004_alter_achievement_is_published"),
        ("tournaments", "0003_alter_tournament_is_published"),
    ]

    def test_existing_content_is_published_without_changing_relations_or_images(self):
        executor = MigrationExecutor(connection)
        latest_targets = executor.loader.graph.leaf_nodes()
        affected_apps = {app_label for app_label, _ in self.migrate_from}
        unaffected_leaves = [node for node in executor.loader.graph.leaf_nodes() if node[0] not in affected_apps]
        old_targets = unaffected_leaves + self.migrate_from
        executor.migrate(old_targets)
        try:
            old_apps = executor.loader.project_state(old_targets).apps

            OldCategory = old_apps.get_model("players", "PlayerCategory")
            OldPlayer = old_apps.get_model("players", "Player")
            OldAchievement = old_apps.get_model("achievements", "Achievement")
            OldTournament = old_apps.get_model("tournaments", "Tournament")

            category = OldCategory.objects.create(name="Legacy", slug="legacy", is_active=False)
            player = OldPlayer.objects.create(
                full_name="Legacy Player", slug="legacy-player", category_id=category.pk,
                profile_image="players/legacy.png", playing_discipline="doubles", biography="Keep biography.",
                is_published=False,
            )
            achievement = OldAchievement.objects.create(
                player_id=player.pk, title="Legacy title", event_name="Legacy event", description="Keep details.",
                image="achievements/legacy.png", is_published=False,
            )
            tournament = OldTournament.objects.create(
                name="Legacy Tournament", slug="legacy-tournament", description="Keep tournament details.",
                poster="tournaments/legacy.png", is_published=False,
            )
            original_ids = (category.pk, player.pk, achievement.pk, tournament.pk)

            new_targets = unaffected_leaves + self.migrate_to
            executor = MigrationExecutor(connection)
            executor.migrate(new_targets)
            new_apps = executor.loader.project_state(new_targets).apps

            NewCategory = new_apps.get_model("players", "PlayerCategory")
            NewPlayer = new_apps.get_model("players", "Player")
            NewAchievement = new_apps.get_model("achievements", "Achievement")
            NewTournament = new_apps.get_model("tournaments", "Tournament")

            migrated_category = NewCategory.objects.get(pk=original_ids[0])
            migrated_player = NewPlayer.objects.get(pk=original_ids[1])
            migrated_achievement = NewAchievement.objects.get(pk=original_ids[2])
            migrated_tournament = NewTournament.objects.get(pk=original_ids[3])
            self.assertTrue(migrated_category.is_active)
            self.assertTrue(migrated_player.is_published)
            self.assertTrue(migrated_achievement.is_published)
            self.assertTrue(migrated_tournament.is_published)
            self.assertEqual(migrated_player.category_id, migrated_category.pk)
            self.assertEqual(migrated_achievement.player_id, migrated_player.pk)
            self.assertEqual(migrated_player.profile_image.name, "players/legacy.png")
            self.assertEqual(migrated_achievement.image.name, "achievements/legacy.png")
            self.assertEqual(migrated_tournament.poster.name, "tournaments/legacy.png")
            self.assertEqual(migrated_player.biography, "Keep biography.")
            self.assertEqual(migrated_achievement.description, "Keep details.")
            self.assertEqual(migrated_tournament.description, "Keep tournament details.")
        finally:
            MigrationExecutor(connection).migrate(latest_targets)
