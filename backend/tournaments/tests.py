from datetime import timedelta

from django.core.exceptions import ValidationError
from django.db import models
from django.db import IntegrityError, transaction
from django.test import TestCase
from django.utils import timezone

from .models import Tournament


class TournamentTests(TestCase):
    def valid_tournament(self, **overrides):
        today = timezone.localdate()
        values = {"name": "City Open", "start_date": today + timedelta(days=10), "end_date": today + timedelta(days=12)}
        values.update(overrides)
        return Tournament(**values)

    def test_tournament_creation_and_slug(self):
        tournament = self.valid_tournament()
        tournament.save()
        self.assertEqual(tournament.slug, "city-open")
        self.assertTrue(tournament.is_published)

    def test_end_date_cannot_precede_start_date(self):
        tournament = self.valid_tournament(end_date=timezone.localdate() + timedelta(days=2))
        with self.assertRaises(ValidationError):
            tournament.full_clean()

    def test_database_rejects_end_date_before_start_date(self):
        today = timezone.localdate()
        with self.assertRaises(IntegrityError):
            with transaction.atomic():
                Tournament.objects.create(name="Invalid dates", start_date=today + timedelta(days=10), end_date=today + timedelta(days=9))

    def test_registration_deadline_cannot_follow_start(self):
        today = timezone.localdate()
        tournament = self.valid_tournament(
            start_date=today + timedelta(days=5),
            end_date=today + timedelta(days=7),
            registration_deadline=today + timedelta(days=6),
        )
        with self.assertRaises(ValidationError):
            tournament.full_clean()

    def test_cancelled_flag_and_derived_event_status(self):
        tournament = self.valid_tournament(is_cancelled=True)
        tournament.full_clean()
        self.assertTrue(tournament.is_cancelled)
        self.assertEqual(tournament.event_status, "cancelled")

    def test_status_is_derived_from_dates(self):
        tournament = self.valid_tournament()
        tournament.full_clean()
        self.assertEqual(tournament.event_status, "upcoming")
        self.assertNotIn("status", {field.name for field in Tournament._meta.fields})

    def test_tournament_has_no_player_or_achievement_relationship(self):
        relations = [field for field in Tournament._meta.get_fields() if isinstance(field, (models.ForeignKey, models.ManyToManyField))]
        self.assertEqual(relations, [])
