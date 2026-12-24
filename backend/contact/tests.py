from django.test import TestCase

from .models import ContactSubmission


class ContactSubmissionTests(TestCase):
    def test_contact_submission_creation_and_status_changes(self):
        enquiry = ContactSubmission.objects.create(
            name="Visitor", email="visitor@example.com", subject="Training", message="Please share details."
        )
        self.assertEqual(enquiry.status, ContactSubmission.Status.NEW)
        enquiry.status = ContactSubmission.Status.IN_PROGRESS
        enquiry.save()
        enquiry.refresh_from_db()
        self.assertEqual(enquiry.status, ContactSubmission.Status.IN_PROGRESS)

    def test_admin_requires_authorized_staff_access(self):
        response = self.client.get("/admin/contact/contactsubmission/")
        self.assertEqual(response.status_code, 302)
        self.assertIn("/admin/login/", response.url)

    def test_admin_is_available_to_superuser_and_models_are_registered(self):
        from django.contrib import admin
        from academy.models import AcademySettings
        from achievements.models import Achievement
        from players.models import Player, PlayerCategory
        from tournaments.models import Tournament

        self.assertTrue(admin.site.is_registered(AcademySettings))
        self.assertTrue(admin.site.is_registered(Achievement))
        self.assertTrue(admin.site.is_registered(Player))
        self.assertTrue(admin.site.is_registered(PlayerCategory))
        self.assertTrue(admin.site.is_registered(Tournament))
        self.assertTrue(admin.site.is_registered(ContactSubmission))

        from django.contrib.auth import get_user_model

        get_user_model().objects.create_superuser(username="admin", email="admin@example.com", password="not-a-real-secret-123")
        self.client.login(username="admin", password="not-a-real-secret-123")
        response = self.client.get("/admin/contact/contactsubmission/")
        self.assertEqual(response.status_code, 200)
