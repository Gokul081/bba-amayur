from django.core.exceptions import ValidationError
from django.db import models
from django.db.models import F, Q
from django.utils import timezone

from config.validators import unique_slug, validate_academy_image


class Tournament(models.Model):
    name = models.CharField(max_length=180)
    slug = models.SlugField(max_length=200, unique=True, blank=True)
    description = models.TextField(blank=True)
    venue = models.CharField(max_length=200, blank=True)
    location = models.CharField(max_length=200, blank=True)
    start_date = models.DateField(null=True, blank=True)
    end_date = models.DateField(null=True, blank=True)
    registration_deadline = models.DateField(null=True, blank=True)
    registration_url = models.URLField(blank=True)
    poster = models.ImageField(upload_to="tournaments/", blank=True, validators=[validate_academy_image])
    is_cancelled = models.BooleanField(default=False)
    is_published = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ("-created_at", "-pk")
        constraints = [
            models.CheckConstraint(condition=Q(end_date__gte=F("start_date")), name="tournament_end_on_or_after_start"),
            models.CheckConstraint(
                condition=Q(registration_deadline__isnull=True) | Q(registration_deadline__lte=F("start_date")),
                name="tournament_registration_deadline_before_start",
            ),
        ]

    def clean(self):
        super().clean()
        errors = {}
        if self.start_date and self.end_date and self.end_date < self.start_date:
            errors["end_date"] = "End date cannot be earlier than the start date."
        if self.registration_deadline and self.start_date and self.registration_deadline > self.start_date:
            errors["registration_deadline"] = "Registration deadline cannot be after the tournament start date."
        if errors:
            raise ValidationError(errors)

    @property
    def event_status(self):
        if self.is_cancelled:
            return "cancelled"
        if not self.start_date or not self.end_date:
            return "unscheduled"
        today = timezone.localdate()
        if today < self.start_date:
            return "upcoming"
        if today > self.end_date:
            return "completed"
        return "ongoing"

    def save(self, *args, **kwargs):
        unique_slug(self, self.name)
        super().save(*args, **kwargs)

    def __str__(self):
        return self.name
