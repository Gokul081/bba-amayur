from django.db import models
from django.db.models import ProtectedError
from django.test import TestCase

from players.models import Player, PlayerCategory
from .models import Achievement


class AchievementTests(TestCase):
    def setUp(self):
        category = PlayerCategory.objects.create(name="Open")
        self.player = Player.objects.create(full_name="A. Example", category=category)

    def test_achievement_belongs_to_player(self):
        achievement = Achievement.objects.create(player=self.player, title="Finalist", event_name="Regional Open")
        self.assertEqual(achievement.player, self.player)
        self.assertEqual(achievement.event_name, "Regional Open")
        self.assertTrue(achievement.is_published)

    def test_player_can_have_multiple_achievements(self):
        Achievement.objects.create(player=self.player, title="Finalist")
        Achievement.objects.create(player=self.player, title="Champion")
        self.assertEqual(self.player.achievements.count(), 2)

    def test_achievement_has_no_tournament_relationship(self):
        relations = [field for field in Achievement._meta.get_fields() if isinstance(field, (models.ForeignKey, models.ManyToManyField))]
        self.assertEqual([field.name for field in relations], ["player"])

    def test_player_with_achievements_cannot_be_deleted(self):
        Achievement.objects.create(player=self.player, title="Finalist")
        with self.assertRaises(ProtectedError):
            self.player.delete()
