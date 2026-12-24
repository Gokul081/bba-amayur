from django.db import models

from config.validators import validate_academy_image
from players.models import Player


class Achievement(models.Model):
    player = models.ForeignKey(Player, on_delete=models.PROTECT, related_name="achievements", null=True, blank=True)
    title = models.CharField(max_length=180, blank=True, default="")
    event_name = models.CharField(max_length=200, blank=True)
    position = models.CharField(max_length=100, blank=True)
    achievement_date = models.DateField(null=True, blank=True)
    description = models.TextField(blank=True)
    image = models.ImageField(upload_to="achievements/", blank=True, validators=[validate_academy_image])
    is_published = models.BooleanField(default=False)
    sort_order = models.PositiveIntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ("-created_at", "-pk")

    def __str__(self):
        return f"{self.title} — {self.player.full_name}"
