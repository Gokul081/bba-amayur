from django.core.exceptions import ValidationError
from django.db import models

from config.validators import unique_slug, validate_academy_image


class PlayerCategory(models.Model):
    name = models.CharField(max_length=100, unique=True)
    slug = models.SlugField(max_length=120, unique=True, blank=True)
    description = models.TextField(blank=True)
    is_active = models.BooleanField(default=True)
    sort_order = models.PositiveIntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ("sort_order", "name")
        verbose_name_plural = "player categories"

    def save(self, *args, **kwargs):
        unique_slug(self, self.name)
        super().save(*args, **kwargs)

    def __str__(self):
        return self.name


class Player(models.Model):
    class Discipline(models.TextChoices):
        SINGLES = "singles", "Singles"
        DOUBLES = "doubles", "Doubles"
        BOTH = "both", "Both"

    full_name = models.CharField(max_length=160)
    slug = models.SlugField(max_length=180, unique=True, blank=True)
    category = models.ForeignKey(PlayerCategory, on_delete=models.PROTECT, related_name="players")
    profile_image = models.ImageField(upload_to="players/", blank=True, validators=[validate_academy_image])
    biography = models.TextField(blank=True)
    playing_discipline = models.CharField(max_length=12, choices=Discipline.choices, default=Discipline.SINGLES)
    is_published = models.BooleanField(default=False)
    sort_order = models.PositiveIntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ("category__sort_order", "full_name", "pk")

    def clean(self):
        super().clean()
        self.full_name = self.full_name.strip()
        if not self.full_name:
            raise ValidationError({"full_name": "Enter the player's name."})

    def save(self, *args, **kwargs):
        self.full_name = self.full_name.strip()
        unique_slug(self, self.full_name)
        super().save(*args, **kwargs)

    def __str__(self):
        return self.full_name
