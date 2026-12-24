from datetime import timedelta
from io import BytesIO
import json
from pathlib import Path
from tempfile import TemporaryDirectory
from urllib.parse import urlparse

from django.conf import settings
from django.contrib.auth import get_user_model
from django.contrib.auth.models import Permission
from django.core.cache import cache
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import SimpleTestCase, override_settings
from django.urls import resolve
from django.utils import timezone
from PIL import Image
from rest_framework.test import APIClient, APITestCase

from achievements.models import Achievement
from academy.models import AcademySettings
from contact.models import ContactSubmission
from players.models import Player, PlayerCategory
from tournaments.models import Tournament


class RootApiUrlConfigurationTests(SimpleTestCase):
    """Guard the public API routes at the project's root URL configuration."""

    def test_public_endpoints_resolve_under_api_v1(self):
        expected_view_names = {
            "/api/v1/health/": "api-health",
            "/api/v1/players/": "player-list",
            "/api/v1/categories/": "category-list",
            "/api/v1/achievements/": "achievement-list",
            "/api/v1/tournaments/": "tournament-list",
            "/api/v1/academy/": "academy-settings",
        }
        for path, expected_name in expected_view_names.items():
            with self.subTest(path=path):
                self.assertEqual(resolve(path).view_name, expected_name)

    def test_django_admin_remains_registered(self):
        self.assertEqual(resolve("/admin/").view_name, "admin:index")

    def test_development_media_urls_are_served(self):
        if settings.DEBUG:
            match = resolve("/media/players/temporary.png")
            self.assertEqual(match.func.__module__, "django.views.static")


class PublicApiEmptyDatabaseTests(APITestCase):
    def test_public_collections_and_academy_return_success_when_empty(self):
        for path in (
            "/api/v1/players/",
            "/api/v1/categories/",
            "/api/v1/achievements/",
            "/api/v1/tournaments/",
        ):
            with self.subTest(path=path):
                response = self.client.get(path)
                self.assertEqual(response.status_code, 200)
                self.assertEqual(response.data["count"], 0)
                self.assertEqual(response.data["results"], [])

        academy = self.client.get("/api/v1/academy/")
        self.assertEqual(academy.status_code, 200)
        self.assertEqual(academy.data, {"configured": False, "academy": None})

    def test_health_endpoint_returns_success(self):
        response = self.client.get("/api/v1/health/")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["status"], "ok")


class AdminDashboardAndEnquiryApiTests(APITestCase):
    def test_anonymous_users_cannot_access_admin_dashboard_or_enquiries(self):
        self.assertEqual(self.client.get("/api/v1/admin/dashboard/").status_code, 403)
        self.assertEqual(self.client.get("/api/v1/admin/enquiries/").status_code, 403)
        self.assertEqual(self.client.get("/api/v1/contact/").status_code, 405)

    def test_staff_dashboard_hides_model_statistics_without_view_permissions(self):
        staff = get_user_model().objects.create_user(username="limited-staff", password="secret", is_staff=True)
        self.client.force_authenticate(user=staff)
        response = self.client.get("/api/v1/admin/dashboard/")
        self.assertEqual(response.status_code, 200)
        self.assertIsNone(response.data["statistics"]["total_players"])
        self.assertEqual(response.data["recent_players"], [])
        self.assertIsNone(response.data["statistics"]["new_enquiries"])

    def test_non_staff_users_cannot_read_enquiries_even_with_model_permission(self):
        member = get_user_model().objects.create_user(username="member", password="secret", is_staff=False)
        member.user_permissions.add(Permission.objects.get(codename="view_contactsubmission"))
        member = get_user_model().objects.get(pk=member.pk)
        self.client.force_authenticate(user=member)
        self.assertEqual(self.client.get("/api/v1/admin/enquiries/").status_code, 403)

    def test_enquiry_read_and_status_update_require_model_permissions(self):
        enquiry = ContactSubmission.objects.create(
            name="Visitor", email="visitor@example.com", subject="Practice", message="Please get back to me."
        )
        staff = get_user_model().objects.create_user(username="enquiry-staff", password="secret", is_staff=True)
        self.client.force_authenticate(user=staff)
        self.assertEqual(self.client.get("/api/v1/admin/enquiries/").status_code, 403)

        staff.user_permissions.add(Permission.objects.get(codename="view_contactsubmission"))
        staff = get_user_model().objects.get(pk=staff.pk)
        self.client.force_authenticate(user=staff)
        listed = self.client.get("/api/v1/admin/enquiries/")
        self.assertEqual(listed.status_code, 200)
        self.assertEqual(listed.data["results"][0]["message"], "Please get back to me.")
        self.assertEqual(self.client.patch(
            f"/api/v1/admin/enquiries/{enquiry.pk}/", {"status": "resolved"}, format="json"
        ).status_code, 403)

        staff.user_permissions.add(Permission.objects.get(codename="change_contactsubmission"))
        staff = get_user_model().objects.get(pk=staff.pk)
        self.client.force_authenticate(user=staff)
        updated = self.client.patch(
            f"/api/v1/admin/enquiries/{enquiry.pk}/", {"status": "resolved"}, format="json"
        )
        self.assertEqual(updated.status_code, 200)
        self.assertEqual(updated.data["status"], ContactSubmission.Status.RESOLVED)


def png_upload(name="player.png"):
    buffer = BytesIO()
    Image.new("RGB", (16, 16), "cyan").save(buffer, format="PNG")
    return SimpleUploadedFile(name, buffer.getvalue(), content_type="image/png")


class PublicApiTests(APITestCase):
    def setUp(self):
        self.today = timezone.localdate()
        self.active_category = PlayerCategory.objects.create(name="Open", is_active=True)
        self.inactive_category = PlayerCategory.objects.create(name="Archived", is_active=False)
        self.player = Player.objects.create(
            full_name="Asha Example", category=self.active_category, playing_discipline="singles", is_published=True
        )
        self.other_player = Player.objects.create(
            full_name="Bela Example", category=self.active_category, playing_discipline="doubles", is_published=True
        )
        self.unpublished_player = Player.objects.create(
            full_name="Private Example", category=self.active_category, is_published=False
        )
        self.hidden_category_player = Player.objects.create(
            full_name="Archived Example", category=self.inactive_category, is_published=True
        )
        self.achievement = Achievement.objects.create(
            player=self.player,
            title="Regional finalist",
            event_name="Regional Open",
            position="Runner-up",
            achievement_date=self.today.replace(year=self.today.year - 1),
            is_published=True,
        )
        Achievement.objects.create(player=self.player, title="Private award", is_published=False)
        Achievement.objects.create(player=self.unpublished_player, title="Hidden player award", is_published=True)
        self.upcoming = Tournament.objects.create(
            name="Upcoming Open", start_date=self.today + timedelta(days=3), end_date=self.today + timedelta(days=5), is_published=True
        )
        self.ongoing = Tournament.objects.create(
            name="Current Open", start_date=self.today - timedelta(days=1), end_date=self.today + timedelta(days=1), is_published=True
        )
        self.completed = Tournament.objects.create(
            name="Past Open", start_date=self.today - timedelta(days=6), end_date=self.today - timedelta(days=4), is_published=True
        )
        self.cancelled = Tournament.objects.create(
            name="Cancelled Open", start_date=self.today + timedelta(days=6), end_date=self.today + timedelta(days=7), is_cancelled=True, is_published=True
        )
        Tournament.objects.create(
            name="Unpublished Open", start_date=self.today + timedelta(days=8), end_date=self.today + timedelta(days=9), is_published=False
        )

    def test_public_players_are_published_and_category_is_active(self):
        response = self.client.get("/api/v1/players/")
        self.assertEqual(response.status_code, 200)
        names = [item["full_name"] for item in response.data["results"]]
        self.assertEqual(names, ["Asha Example", "Bela Example"])
        self.assertEqual(response.data["results"][0]["category"]["slug"], "open")

    def test_player_detail_includes_only_published_achievements(self):
        response = self.client.get(f"/api/v1/players/{self.player.slug}/")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["category"]["name"], "Open")
        self.assertEqual([item["title"] for item in response.data["achievements"]], ["Regional finalist"])

    def test_unpublished_player_detail_is_hidden(self):
        response = self.client.get(f"/api/v1/players/{self.unpublished_player.slug}/")
        self.assertEqual(response.status_code, 404)

    def test_player_search_category_discipline_and_pagination(self):
        searched = self.client.get("/api/v1/players/?search=bela")
        self.assertEqual([item["slug"] for item in searched.data["results"]], [self.other_player.slug])
        response = self.client.get("/api/v1/players/?search=asha&category=open&playing_discipline=singles")
        self.assertEqual([item["slug"] for item in response.data["results"]], [self.player.slug])
        self.assertEqual(self.client.get("/api/v1/players/?search=not-found").data["count"], 0)
        self.assertEqual(self.client.get("/api/v1/categories/?search=open").data["count"], 1)
        self.assertEqual(self.client.get("/api/v1/players/?category=archived").data["count"], 0)
        for index in range(13):
            Player.objects.create(full_name=f"Page Player {index:02}", category=self.active_category, is_published=True)
        page = self.client.get("/api/v1/players/?page_size=5&page=2")
        self.assertEqual(page.data["count"], 15)
        self.assertEqual(len(page.data["results"]), 5)
        self.assertIsNotNone(page.data["next"])

    def test_players_are_sorted_by_category_then_name_across_pages_and_filtering(self):
        self.active_category.is_active = False
        self.active_category.save(update_fields=("is_active",))
        ranked = [
            PlayerCategory.objects.create(name=name, slug=slug, sort_order=rank)
            for name, slug, rank in (("D+", "d-plus", 1), ("D", "d", 2), ("P", "p", 4), ("G", "g", 7))
        ]
        for name, category in (
            ("Zoe Dplus", ranked[0]), ("Alex Dplus", ranked[0]), ("Aaron D", ranked[1]),
            ("Peta P", ranked[2]), ("Gia G", ranked[3]),
        ):
            Player.objects.create(full_name=name, category=category, is_published=True)

        first = self.client.get("/api/v1/players/?page_size=2&page=1")
        second = self.client.get(first.data["next"])
        third = self.client.get(second.data["next"])
        names = [item["full_name"] for response in (first, second, third) for item in response.data["results"]]
        self.assertEqual(names, ["Alex Dplus", "Zoe Dplus", "Aaron D", "Peta P", "Gia G"])

        filtered = self.client.get("/api/v1/players/?category=d-plus")
        self.assertEqual([item["full_name"] for item in filtered.data["results"]], ["Alex Dplus", "Zoe Dplus"])

    def test_categories_only_show_active_with_published_player_count(self):
        response = self.client.get("/api/v1/categories/")
        self.assertEqual(response.data["count"], 1)
        self.assertEqual(response.data["results"][0]["public_player_count"], 2)

    def test_achievement_filters_and_visibility(self):
        response = self.client.get(
            f"/api/v1/achievements/?player={self.player.slug}&year={self.today.year - 1}&position=runner&search=regional"
        )
        self.assertEqual(response.data["count"], 1)
        self.assertEqual(response.data["results"][0]["player"]["slug"], self.player.slug)
        self.assertEqual(self.client.get("/api/v1/achievements/?year=bad").status_code, 400)

    def test_achievements_use_stable_newest_first_order_across_pages(self):
        created = [Achievement.objects.create(
            player=self.player, title=f"Legacy heading {index}", event_name=f"Event {index}", is_published=True
        ) for index in range(3)]
        stamp = timezone.now() + timedelta(days=1)
        Achievement.objects.filter(pk__in=[item.pk for item in created]).update(created_at=stamp)
        response = self.client.get("/api/v1/achievements/?page_size=1&ordering=achievement_date")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["results"][0]["id"], created[-1].pk)
        next_page = self.client.get(response.data["next"])
        self.assertEqual(next_page.data["results"][0]["id"], created[-2].pk)

    def test_published_achievement_without_player_is_publicly_visible(self):
        unassigned = Achievement.objects.create(event_name="Open court event", is_published=True)
        response = self.client.get("/api/v1/achievements/")
        item = next(row for row in response.data["results"] if row["id"] == unassigned.pk)
        self.assertIsNone(item["player"])

    def test_tournament_status_filtering_and_visibility(self):
        for tournament, event_status in (
            (self.upcoming, "upcoming"), (self.ongoing, "ongoing"), (self.completed, "completed"), (self.cancelled, "cancelled")
        ):
            response = self.client.get(f"/api/v1/tournaments/?status={event_status}")
            self.assertEqual(response.status_code, 200)
            self.assertEqual(response.data["count"], 1)
            self.assertEqual(response.data["results"][0]["event_status"], event_status)
        self.assertEqual(self.client.get("/api/v1/tournaments/?status=stale").status_code, 400)
        self.assertEqual(self.client.get("/api/v1/tournaments/unpublished-open/").status_code, 404)

    def test_tournaments_are_newest_first_across_pages_and_undated_items_are_upcoming(self):
        created = [
            Tournament.objects.create(name=f"Newest ordering {index}", is_published=True)
            for index in range(3)
        ]
        response = self.client.get("/api/v1/tournaments/?page_size=1")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["results"][0]["id"], created[-1].pk)
        next_page = self.client.get(response.data["next"])
        self.assertEqual(next_page.data["results"][0]["id"], created[-2].pk)
        upcoming = self.client.get("/api/v1/tournaments/?status=upcoming")
        self.assertIn("Newest ordering 2", [item["name"] for item in upcoming.data["results"]])

    def test_academy_empty_response_and_public_settings(self):
        self.assertEqual(self.client.get("/api/v1/academy/").data, {"configured": False, "academy": None})
        settings = AcademySettings.objects.create(tagline="Train with purpose", contact_email="hello@example.com")
        response = self.client.get("/api/v1/academy/")
        self.assertEqual(response.data["configured"], True)
        self.assertEqual(response.data["academy"]["academy_name"], settings.academy_name)
        self.assertEqual(response.data["academy"]["contact_email"], "hello@example.com")
        self.assertNotIn("created_at", response.data["academy"])

    def test_contact_creation_returns_no_submitted_message_and_has_no_read_endpoint(self):
        payload = {"name": "Visitor", "email": "visitor@example.com", "subject": "Training", "message": "Please call me."}
        response = self.client.post("/api/v1/contact/", payload, format="json")
        self.assertEqual(response.status_code, 201)
        self.assertNotIn("message", response.data)
        self.assertEqual(ContactSubmission.objects.get().message, payload["message"])
        self.assertEqual(self.client.get("/api/v1/contact/").status_code, 405)
        self.assertEqual(self.client.get("/api/v1/contact/1/").status_code, 404)

    def test_anonymous_and_non_admin_writes_are_rejected(self):
        category_payload = {"name": "New Category"}
        self.assertEqual(self.client.post("/api/v1/categories/", category_payload, format="json").status_code, 403)
        user = get_user_model().objects.create_user(username="regular", password="test-password-123")
        self.client.force_authenticate(user=user)
        self.assertEqual(self.client.post("/api/v1/categories/", category_payload, format="json").status_code, 403)

    def test_cors_allows_frontend_origin_with_credentials(self):
        for origin in ("http://localhost:5173", "http://127.0.0.1:5173"):
            with self.subTest(origin=origin):
                response = self.client.get("/api/v1/health/", HTTP_ORIGIN=origin)
                self.assertEqual(response["Access-Control-Allow-Origin"], origin)
                self.assertEqual(response["Access-Control-Allow-Credentials"], "true")

    def test_contact_submission_is_throttled(self):
        cache.clear()
        payload = {"name": "Visitor", "email": "visitor@example.com", "subject": "Training", "message": "Question"}
        for _ in range(5):
            self.assertEqual(self.client.post("/api/v1/contact/", payload, format="json").status_code, 201)
        self.assertEqual(self.client.post("/api/v1/contact/", payload, format="json").status_code, 429)
        cache.clear()


class AdminApiTests(APITestCase):
    def setUp(self):
        self.admin = get_user_model().objects.create_superuser(
            username="admin", email="admin@example.com", password="api-test-password-123"
        )
        self.client.force_authenticate(user=self.admin)
        self.category = PlayerCategory.objects.create(name="Admin category")

    def test_player_creation_uses_discipline_default_and_partial_edit_preserves_existing_value(self):
        response = self.client.post("/api/v1/players/", {
            "full_name": "Discipline default player", "category_id": self.category.pk,
        }, format="json")
        self.assertEqual(response.status_code, 201, response.data)
        player = Player.objects.get(pk=response.data["id"])
        self.assertEqual(player.playing_discipline, Player.Discipline.SINGLES)
        self.assertTrue(player.is_published)
        public_slugs = [item["slug"] for item in APIClient().get("/api/v1/players/").data["results"]]
        self.assertIn(player.slug, public_slugs)
        player.playing_discipline = Player.Discipline.DOUBLES
        player.save(update_fields=["playing_discipline"])
        update = self.client.patch(f"/api/v1/players/{player.slug}/", {"is_published": True}, format="json")
        self.assertEqual(update.status_code, 200)
        player.refresh_from_db()
        self.assertEqual(player.playing_discipline, Player.Discipline.DOUBLES)

    def test_achievement_creation_accepts_only_name_description_and_image_without_player_selection(self):
        response = self.client.post("/api/v1/achievements/", {
            "event_name": "County Open", "description": "Reached the final.",
        }, format="json")
        self.assertEqual(response.status_code, 201, response.data)
        achievement = Achievement.objects.get(pk=response.data["id"])
        self.assertIsNone(achievement.player_id)
        self.assertEqual(achievement.title, "County Open")
        self.assertEqual(achievement.description, "Reached the final.")
        self.assertTrue(achievement.is_published)
        public_ids = [item["id"] for item in APIClient().get("/api/v1/achievements/").data["results"]]
        self.assertIn(achievement.pk, public_ids)

    def test_tournament_can_be_created_with_name_and_poster_only_and_defaults_public(self):
        with TemporaryDirectory() as media_root, override_settings(MEDIA_ROOT=media_root):
            poster = png_upload("event-poster.png")
            response = self.client.post(
                "/api/v1/tournaments/", {"name": "Name Only Open", "poster": poster}, format="multipart"
            )
            self.assertEqual(response.status_code, 201, response.data)
            tournament = Tournament.objects.get(pk=response.data["id"])
            self.assertTrue(tournament.is_published)
            self.assertEqual(tournament.slug, "name-only-open")
            self.assertTrue(tournament.poster.name.startswith("tournaments/"))
            self.assertTrue(tournament.poster.storage.exists(tournament.poster.name))
            stored_path = tournament.poster.name
            second = self.client.post("/api/v1/tournaments/", {"name": "Name Only Open"}, format="json")
            self.assertEqual(second.status_code, 201, second.data)
            self.assertEqual(second.data["slug"], "name-only-open-2")
            update = self.client.patch(
                f"/api/v1/tournaments/{tournament.slug}/", {"name": "Name Only Open Renamed"}, format="json"
            )
            self.assertEqual(update.status_code, 200, update.data)
            tournament.refresh_from_db()
            self.assertEqual(tournament.poster.name, stored_path)
            public = APIClient().get("/api/v1/tournaments/")
            self.assertIn(tournament.pk, [item["id"] for item in public.data["results"]])

    def test_tournament_edit_only_changes_name_and_optional_poster(self):
        tournament = Tournament.objects.create(
            name="Legacy tournament", description="Keep this description", venue="Main hall", location="Amayur",
            start_date=timezone.localdate() + timedelta(days=5), end_date=timezone.localdate() + timedelta(days=6),
            registration_deadline=timezone.localdate() + timedelta(days=4), registration_url="https://example.com/register",
            is_cancelled=True, is_published=False,
        )
        response = self.client.patch(
            f"/api/v1/tournaments/{tournament.slug}/", {"name": "Legacy tournament renamed"}, format="json"
        )
        self.assertEqual(response.status_code, 200, response.data)
        tournament.refresh_from_db()
        self.assertEqual(tournament.name, "Legacy tournament renamed")
        self.assertEqual(tournament.description, "Keep this description")
        self.assertEqual(tournament.venue, "Main hall")
        self.assertEqual(tournament.location, "Amayur")
        self.assertEqual(tournament.start_date, timezone.localdate() + timedelta(days=5))
        self.assertEqual(tournament.end_date, timezone.localdate() + timedelta(days=6))
        self.assertEqual(tournament.registration_url, "https://example.com/register")
        self.assertTrue(tournament.is_cancelled)
        self.assertFalse(tournament.is_published)

    def test_staff_can_see_unpublished_content_and_manage_models(self):
        draft = Player.objects.create(full_name="Admin draft", category=self.category, is_published=False)
        self.assertEqual(self.client.get("/api/v1/players/").data["count"], 1)
        self.assertEqual(self.client.get(f"/api/v1/players/{draft.slug}/").status_code, 200)

        category_response = self.client.post("/api/v1/categories/", {"name": "Managed category"}, format="json")
        self.assertEqual(category_response.status_code, 201)
        new_category = category_response.data["id"]
        category_update = self.client.patch(f"/api/v1/categories/{category_response.data['slug']}/", {"is_active": False}, format="json")
        self.assertEqual(category_update.status_code, 200)
        category_update = self.client.patch(f"/api/v1/categories/{category_response.data['slug']}/", {"is_active": True}, format="json")
        self.assertEqual(category_update.status_code, 200)
        player_response = self.client.post(
            "/api/v1/players/",
            {"full_name": "Managed player", "category_id": new_category, "playing_discipline": "both", "is_published": False},
            format="json",
        )
        self.assertEqual(player_response.status_code, 201)
        self.assertEqual(player_response.data["category"]["id"], new_category)
        self.assertNotIn("biography", player_response.data)
        update = self.client.patch(f"/api/v1/players/{player_response.data['slug']}/", {"is_published": True}, format="json")
        self.assertEqual(update.status_code, 200)
        achievement_response = self.client.post(
            "/api/v1/achievements/",
            {"player_id": draft.pk, "event_name": "Admin award", "is_published": False},
            format="json",
        )
        self.assertEqual(achievement_response.status_code, 201)
        achievement_update = self.client.patch(
            f"/api/v1/achievements/{achievement_response.data['id']}/", {"is_published": True}, format="json"
        )
        self.assertEqual(achievement_update.status_code, 200)
        today = timezone.localdate()
        tournament_response = self.client.post(
            "/api/v1/tournaments/",
            {"name": "Managed tournament", "start_date": str(today + timedelta(days=2)), "end_date": str(today + timedelta(days=3))},
            format="json",
        )
        self.assertEqual(tournament_response.status_code, 201)
        self.assertEqual(tournament_response.data["event_status"], "upcoming")
        tournament_update = self.client.patch(
            f"/api/v1/tournaments/{tournament_response.data['slug']}/", {"is_cancelled": True}, format="json"
        )
        self.assertEqual(tournament_update.status_code, 200)
        self.assertEqual(tournament_update.data["event_status"], "cancelled")

    def test_protected_deletions_return_conflict(self):
        player = Player.objects.create(full_name="Protected player", category=self.category)
        Achievement.objects.create(player=player, title="Protected achievement")
        self.assertEqual(self.client.delete(f"/api/v1/players/{player.slug}/").status_code, 409)
        self.assertEqual(self.client.delete(f"/api/v1/categories/{self.category.slug}/").status_code, 409)

    def test_non_admin_staff_without_model_permissions_cannot_write(self):
        staff = get_user_model().objects.create_user(username="limited-staff", password="test-password-123", is_staff=True)
        self.client.force_authenticate(user=staff)
        self.assertEqual(self.client.get("/api/v1/players/").data["count"], 0)
        response = self.client.post("/api/v1/categories/", {"name": "No permission"}, format="json")
        self.assertEqual(response.status_code, 403)

    @override_settings(STORAGES={"default": {"BACKEND": "django.core.files.storage.InMemoryStorage"}, "staticfiles": {"BACKEND": "django.contrib.staticfiles.storage.StaticFilesStorage"}})
    def test_multipart_image_upload_and_absolute_image_url(self):
        response = self.client.post(
            "/api/v1/players/",
            {"full_name": "Photo player", "category_id": self.category.pk, "profile_image": png_upload()},
            format="multipart",
        )
        self.assertEqual(response.status_code, 201)
        self.assertTrue(response.data["profile_image"].startswith("http://testserver/media/players/"))

    def test_uploaded_player_image_is_saved_and_retrievable_from_media_url(self):
        with TemporaryDirectory(prefix="bba-media-test-") as media_root:
            with override_settings(
                MEDIA_ROOT=media_root,
                MEDIA_URL="/media/",
                ROOT_URLCONF="api.testing_urls",
            ):
                response = self.client.post(
                    "/api/v1/players/",
                    {
                        "full_name": "Media Verification Player",
                        "category_id": self.category.pk,
                        "profile_image": png_upload("verified-player.png"),
                    },
                    format="multipart",
                )
                self.assertEqual(response.status_code, 201)
                player = Player.objects.get(slug=response.data["slug"])
                self.assertEqual(player.profile_image.name, "players/verified-player.png")
                saved_path = Path(media_root, player.profile_image.name)
                self.assertTrue(saved_path.is_file())

                image_url = response.data["profile_image"]
                self.assertTrue(image_url.startswith("http://testserver/media/players/"))
                image_response = self.client.get(urlparse(image_url).path)
                self.assertEqual(image_response.status_code, 200)
                self.assertEqual(image_response["Content-Type"], "image/png")
                received_bytes = b"".join(image_response.streaming_content)
                image_response.close()
                self.assertEqual(received_bytes, saved_path.read_bytes())

    @override_settings(STORAGES={
        "default": {"BACKEND": "django.core.files.storage.InMemoryStorage"},
        "staticfiles": {"BACKEND": "django.contrib.staticfiles.storage.StaticFilesStorage"},
    })
    def test_admin_player_publication_workflow_controls_public_api_visibility(self):
        created = self.client.post(
            "/api/v1/players/",
            {
                "full_name": "Published Integration Player",
                "category_id": self.category.pk,
                "profile_image": png_upload("integration-player.png"),
                "is_published": "false",
            },
            format="multipart",
        )
        self.assertEqual(created.status_code, 201)
        self.assertFalse(created.data["is_published"])
        self.assertIn("/media/players/integration-player", created.data["profile_image"])
        public = APIClient()
        hidden = public.get("/api/v1/players/")
        self.assertFalse(any(item["slug"] == created.data["slug"] for item in hidden.data["results"]))

        published = self.client.patch(
            f"/api/v1/players/{created.data['slug']}/", {"is_published": True}, format="json"
        )
        self.assertEqual(published.status_code, 200)
        visible = public.get("/api/v1/players/")
        result = next(item for item in visible.data["results"] if item["slug"] == created.data["slug"])
        self.assertEqual(result["full_name"], "Published Integration Player")
        self.assertEqual(result["category"]["name"], "Admin category")
        self.assertTrue(result["profile_image"].endswith("integration-player.png"))

    def test_admin_can_create_and_update_academy_settings(self):
        created = self.client.post("/api/v1/academy/", {"tagline": "Ready to rally"}, format="json")
        self.assertEqual(created.status_code, 201)
        self.assertEqual(created.data["academy"]["academy_name"], "BBA AMAYUR")
        updated = self.client.patch("/api/v1/academy/", {"tagline": "Play with purpose"}, format="json")
        self.assertEqual(updated.status_code, 200)
        self.assertEqual(updated.data["academy"]["tagline"], "Play with purpose")

    @override_settings(STORAGES={
        "default": {"BACKEND": "django.core.files.storage.InMemoryStorage"},
        "staticfiles": {"BACKEND": "django.contrib.staticfiles.storage.StaticFilesStorage"},
    })
    def test_academy_hero_image_upload_public_url_replacement_and_preservation(self):
        created = self.client.post("/api/v1/academy/", {
            "academy_name": "BBA AMAYUR", "hero_image": png_upload("hero-first.png"),
        }, format="multipart")
        self.assertEqual(created.status_code, 201)
        first_url = created.data["academy"]["hero_image"]
        self.assertTrue(first_url.startswith("http://testserver/media/academy/hero/"))
        settings = AcademySettings.objects.get()
        self.assertTrue(settings.hero_image.name.startswith("academy/hero/"))

        public = APIClient()
        public_data = public.get("/api/v1/academy/")
        self.assertEqual(public_data.status_code, 200)
        self.assertEqual(public_data.data["academy"]["hero_image"], first_url)
        self.assertEqual(public.patch("/api/v1/academy/", {"hero_image": png_upload("nope.png")}, format="multipart").status_code, 403)

        replaced = self.client.patch("/api/v1/academy/", {"hero_image": png_upload("hero-second.png")}, format="multipart")
        self.assertEqual(replaced.status_code, 200)
        second_url = replaced.data["academy"]["hero_image"]
        self.assertNotEqual(first_url, second_url)
        self.assertTrue(second_url.endswith("hero-second.png"))
        second_path = AcademySettings.objects.get().hero_image.name

        unchanged = self.client.patch("/api/v1/academy/", {"tagline": "Updated while keeping the image"}, format="json")
        self.assertEqual(unchanged.status_code, 200)
        self.assertEqual(unchanged.data["academy"]["hero_image"], second_url)
        self.assertEqual(AcademySettings.objects.get().hero_image.name, second_path)
        cleared = self.client.patch("/api/v1/academy/", {"hero_image": None}, format="json")
        self.assertEqual(cleared.status_code, 200)
        self.assertIsNone(cleared.data["academy"]["hero_image"])
        self.assertFalse(AcademySettings.objects.get().hero_image)

    def test_academy_hero_image_real_upload_is_persisted_and_public_url_is_retrievable(self):
        with TemporaryDirectory(prefix="bba-hero-media-test-") as media_root:
            with override_settings(
                MEDIA_ROOT=media_root,
                MEDIA_URL="/media/",
                ROOT_URLCONF="api.testing_urls",
                STORAGES={
                    "default": {"BACKEND": "django.core.files.storage.FileSystemStorage"},
                    "staticfiles": {"BACKEND": "django.contrib.staticfiles.storage.StaticFilesStorage"},
                },
            ):
                AcademySettings.objects.create(academy_name="BBA AMAYUR")
                uploaded_file = png_upload("real-hero.png")
                updated = self.client.patch("/api/v1/academy/", {"hero_image": uploaded_file}, format="multipart")
                self.assertEqual(updated.status_code, 200)
                self.assertIn("hero_image", updated.wsgi_request.FILES)

                settings = AcademySettings.objects.get()
                self.assertEqual(settings.hero_image.name, "academy/hero/real-hero.png")
                stored_path = Path(media_root, settings.hero_image.name)
                self.assertTrue(stored_path.is_file())

                public = APIClient()
                academy = public.get("/api/v1/academy/")
                self.assertEqual(academy.status_code, 200)
                hero_url = academy.data["academy"]["hero_image"]
                self.assertTrue(hero_url.startswith("http://testserver/media/academy/hero/"))
                image_response = public.get(urlparse(hero_url).path)
                self.assertEqual(image_response.status_code, 200)
                self.assertEqual(image_response["Content-Type"], "image/png")
                image_response.close()

                replacement = self.client.patch("/api/v1/academy/", {"hero_image": png_upload("real-hero-replacement.png")}, format="multipart")
                self.assertEqual(replacement.status_code, 200)
                self.assertEqual(AcademySettings.objects.get().hero_image.name, "academy/hero/real-hero-replacement.png")
                self.assertTrue(Path(media_root, "academy/hero/real-hero-replacement.png").is_file())

                cleared = self.client.patch("/api/v1/academy/", {"hero_image": None}, format="json")
                self.assertEqual(cleared.status_code, 200)
                self.assertIsNone(cleared.data["academy"]["hero_image"])
                self.assertIsNone(public.get("/api/v1/academy/").data["academy"]["hero_image"])

    def test_academy_hero_image_rejects_invalid_uploads(self):
        response = self.client.post("/api/v1/academy/", {
            "academy_name": "BBA AMAYUR",
            "hero_image": SimpleUploadedFile("not-an-image.png", b"invalid image data", content_type="image/png"),
        }, format="multipart")
        self.assertEqual(response.status_code, 400)
        self.assertIn("hero_image", response.data)

        oversized_buffer = BytesIO()
        Image.effect_noise((1800, 1800), 100).convert("RGB").save(oversized_buffer, format="PNG")
        oversized_bytes = oversized_buffer.getvalue()
        self.assertGreater(len(oversized_bytes), 5 * 1024 * 1024)
        oversized = self.client.post("/api/v1/academy/", {
            "academy_name": "BBA AMAYUR",
            "hero_image": SimpleUploadedFile("oversized.png", oversized_bytes, content_type="image/png"),
        }, format="multipart")
        self.assertEqual(oversized.status_code, 400)
        self.assertIn("5 MB or smaller", str(oversized.data["hero_image"]))

    def test_full_publication_and_contact_workflow_uses_database_records(self):
        public = APIClient()
        category_response = self.client.post("/api/v1/categories/", {"name": "Workflow group"}, format="json")
        self.assertEqual(category_response.status_code, 201)
        player_response = self.client.post("/api/v1/players/", {
            "full_name": "Workflow player", "category_id": category_response.data["id"], "is_published": False,
        }, format="json")
        self.assertEqual(player_response.status_code, 201)
        self.assertEqual(public.get("/api/v1/players/").data["count"], 0)
        self.assertEqual(public.get(f"/api/v1/players/{player_response.data['slug']}/").status_code, 404)

        achievement = self.client.post("/api/v1/achievements/", {
            "player_id": player_response.data["id"], "title": "Workflow achievement", "event_name": "Academy event",
            "achievement_date": str(timezone.localdate()), "is_published": False,
        }, format="json")
        self.assertEqual(achievement.status_code, 201)
        self.assertNotIn("tournament", achievement.data)
        self.client.patch(f"/api/v1/players/{player_response.data['slug']}/", {"is_published": True}, format="json")
        self.assertEqual(public.get("/api/v1/players/").data["count"], 1)
        self.assertEqual(public.get("/api/v1/achievements/").data["count"], 0)
        self.client.patch(f"/api/v1/achievements/{achievement.data['id']}/", {"is_published": True}, format="json")
        detail = public.get(f"/api/v1/players/{player_response.data['slug']}/")
        self.assertEqual([item["title"] for item in detail.data["achievements"]], ["Workflow achievement"])

        today = timezone.localdate()
        tournament = self.client.post("/api/v1/tournaments/", {
            "name": "Workflow tournament", "start_date": str(today + timedelta(days=5)),
            "end_date": str(today + timedelta(days=6)), "registration_deadline": str(today + timedelta(days=4)),
            "is_published": False,
        }, format="json")
        self.assertEqual(tournament.status_code, 201)
        self.assertEqual(public.get("/api/v1/tournaments/").data["count"], 0)
        published = self.client.patch(f"/api/v1/tournaments/{tournament.data['slug']}/", {"is_published": True}, format="json")
        self.assertEqual(public.get("/api/v1/tournaments/").data["results"][0]["event_status"], "upcoming")
        cancelled = self.client.patch(f"/api/v1/tournaments/{tournament.data['slug']}/", {"is_cancelled": True}, format="json")
        self.assertEqual(cancelled.data["event_status"], "cancelled")
        invalid_dates = self.client.post("/api/v1/tournaments/", {
            "name": "Invalid workflow event", "start_date": str(today + timedelta(days=5)),
            "end_date": str(today + timedelta(days=4)),
        }, format="json")
        self.assertEqual(invalid_dates.status_code, 400)

        academy = self.client.post("/api/v1/academy/", {
            "tagline": "Test-only academy settings", "contact_email": "test@example.invalid", "instagram_url": "",
        }, format="json")
        self.assertEqual(academy.status_code, 201)
        self.assertEqual(public.get("/api/v1/academy/").data["academy"]["tagline"], "Test-only academy settings")
        enquiry = public.post("/api/v1/contact/", {
            "name": "Temporary visitor", "email": "visitor@example.invalid", "subject": "Test enquiry", "message": "Disposable test message.",
        }, format="json")
        self.assertEqual(enquiry.status_code, 201)
        inbox = self.client.get("/api/v1/admin/enquiries/")
        self.assertEqual(inbox.status_code, 200)
        self.assertEqual(inbox.data["results"][0]["message"], "Disposable test message.")
        status_update = self.client.patch(
            f"/api/v1/admin/enquiries/{inbox.data['results'][0]['id']}/", {"status": "resolved"}, format="json"
        )
        self.assertEqual(status_update.data["status"], "resolved")
        self.assertEqual(public.get("/api/v1/admin/enquiries/").status_code, 403)

    @override_settings(STORAGES={"default": {"BACKEND": "django.core.files.storage.InMemoryStorage"}, "staticfiles": {"BACKEND": "django.contrib.staticfiles.storage.StaticFilesStorage"}})
    def test_achievement_and_tournament_image_uploads_return_absolute_urls(self):
        player = Player.objects.create(full_name="Image workflow player", category=self.category)
        achievement = self.client.post("/api/v1/achievements/", {
            "player_id": player.pk, "event_name": "Image achievement",
            "image": png_upload("achievement.png"),
        }, format="multipart")
        self.assertEqual(achievement.status_code, 201)
        self.assertIn("/media/achievements/", achievement.data["image"])
        today = timezone.localdate()
        tournament = self.client.post("/api/v1/tournaments/", {
            "name": "Image tournament", "start_date": str(today + timedelta(days=2)),
            "end_date": str(today + timedelta(days=3)), "poster": png_upload("poster.png"),
        }, format="multipart")
        self.assertEqual(tournament.status_code, 201)
        self.assertIn("/media/tournaments/", tournament.data["poster"])


class SessionAuthenticationApiTests(APITestCase):
    def test_csrf_login_current_user_and_logout(self):
        user = get_user_model().objects.create_user(
            username="session-admin", email="session@example.com", password="session-password-123", is_staff=True
        )
        client = APIClient(enforce_csrf_checks=True)
        csrf_response = client.get("/api/v1/auth/csrf/")
        self.assertEqual(csrf_response.status_code, 200)
        csrf_token = json.loads(csrf_response.content)["csrf_token"]
        self.assertIn("csrftoken", client.cookies)
        login_response = client.post(
            "/api/v1/auth/login/", {"username": user.username, "password": "session-password-123"},
            format="json", HTTP_X_CSRFTOKEN=csrf_token,
        )
        self.assertEqual(login_response.status_code, 200)
        self.assertEqual(client.get("/api/v1/auth/me/").data["username"], user.username)
        csrf_token = client.cookies["csrftoken"].value
        logout_response = client.post("/api/v1/auth/logout/", {}, format="json", HTTP_X_CSRFTOKEN=csrf_token)
        self.assertEqual(logout_response.status_code, 200)
        self.assertEqual(client.get("/api/v1/auth/me/").status_code, 403)

    def test_login_rotates_csrf_and_authenticated_achievement_post_needs_fresh_token(self):
        user = get_user_model().objects.create_user(
            username="publishing-staff", password="session-password-123", is_staff=True
        )
        user.user_permissions.add(Permission.objects.get(
            content_type__app_label="achievements", codename="add_achievement"
        ))
        client = APIClient(enforce_csrf_checks=True)
        before_login = client.get("/api/v1/auth/csrf/")
        self.assertEqual(before_login.status_code, 200)
        stale_token = json.loads(before_login.content)["csrf_token"]

        login_response = client.post(
            "/api/v1/auth/login/", {"username": user.username, "password": "session-password-123"},
            format="json", HTTP_X_CSRFTOKEN=stale_token,
        )
        self.assertEqual(login_response.status_code, 200)
        self.assertEqual(client.get("/api/v1/auth/me/").data["username"], user.username)

        stale_post = client.post(
            "/api/v1/achievements/", {"event_name": "Stale token"},
            format="json", HTTP_X_CSRFTOKEN=stale_token,
        )
        self.assertEqual(stale_post.status_code, 403)

        refreshed = client.get("/api/v1/auth/csrf/")
        self.assertEqual(refreshed.status_code, 200)
        current_token = json.loads(refreshed.content)["csrf_token"]
        self.assertNotEqual(current_token, stale_token)
        created = client.post(
            "/api/v1/achievements/", {"event_name": "Fresh token", "description": "Created after login."},
            format="json", HTTP_X_CSRFTOKEN=current_token,
        )
        self.assertEqual(created.status_code, 201, created.data)
        self.assertTrue(Achievement.objects.get(pk=created.data["id"]).is_published)

    def test_non_staff_cannot_login_as_admin(self):
        get_user_model().objects.create_user(username="member", password="member-password-123", is_staff=False)
        response = self.client.post(
            "/api/v1/auth/login/", {"username": "member", "password": "member-password-123"}, format="json"
        )
        self.assertEqual(response.status_code, 400)

    def test_invalid_password_is_rejected_and_login_requires_csrf(self):
        user = get_user_model().objects.create_user(
            username="valid-staff", password="valid-password-123", is_staff=True
        )
        invalid = self.client.post(
            "/api/v1/auth/login/", {"username": user.username, "password": "wrong-password"}, format="json"
        )
        self.assertEqual(invalid.status_code, 400)

        client = APIClient(enforce_csrf_checks=True)
        client.get("/api/v1/auth/csrf/")
        rejected = client.post(
            "/api/v1/auth/login/", {"username": user.username, "password": "valid-password-123"}, format="json"
        )
        self.assertEqual(rejected.status_code, 403)
