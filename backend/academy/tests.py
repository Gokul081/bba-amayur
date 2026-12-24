from django.test import TestCase
from django.contrib.auth import get_user_model
from django.db import IntegrityError, transaction

from .models import AcademySettings


class AcademySettingsTests(TestCase):
    def test_default_settings_creation(self):
        settings = AcademySettings.objects.create()
        self.assertEqual(settings.academy_name, "BBA AMAYUR")
        self.assertEqual(AcademySettings.objects.count(), 1)

    def test_saving_another_instance_updates_the_singleton(self):
        first = AcademySettings.objects.create(tagline="First")
        second = AcademySettings(academy_name="BBA AMAYUR", tagline="Updated")
        second.save()
        self.assertEqual(first.pk, second.pk)
        self.assertEqual(AcademySettings.objects.count(), 1)
        self.assertEqual(AcademySettings.objects.get().tagline, "Updated")

    def test_admin_singleton_list_redirects_to_edit_record(self):
        settings = AcademySettings.objects.create()
        get_user_model().objects.create_superuser(username="admin", email="admin@example.com", password="not-a-real-secret-123")
        self.client.login(username="admin", password="not-a-real-secret-123")
        response = self.client.get("/admin/academy/academysettings/")
        self.assertRedirects(response, f"/admin/academy/academysettings/{settings.pk}/change/", fetch_redirect_response=False)

    def test_database_rejects_noncanonical_settings_id(self):
        with self.assertRaises(IntegrityError):
            with transaction.atomic():
                AcademySettings.objects.bulk_create([AcademySettings(pk=2, academy_name="BBA AMAYUR")])
