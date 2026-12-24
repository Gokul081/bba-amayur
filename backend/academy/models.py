from django.db import models
from config.validators import validate_academy_image


class AcademySettings(models.Model):
    academy_name = models.CharField(max_length=160, default="BBA AMAYUR")
    tagline = models.CharField(max_length=240, blank=True)
    about_description = models.TextField(blank=True)
    hero_image = models.ImageField(upload_to="academy/hero/", blank=True, null=True, validators=[validate_academy_image])
    contact_number = models.CharField(max_length=40, blank=True)
    contact_email = models.EmailField(blank=True)
    address = models.TextField(blank=True)
    location_url = models.URLField(blank=True)
    instagram_url = models.URLField(blank=True)
    facebook_url = models.URLField(blank=True)
    youtube_url = models.URLField(blank=True)
    whatsapp_number = models.CharField(max_length=40, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        constraints = [models.CheckConstraint(condition=models.Q(pk=1), name="academy_settings_single_row")]
        verbose_name_plural = "academy settings"

    def save(self, *args, **kwargs):
        existing = type(self).objects.filter(pk=1).only("created_at").first()
        if existing and self._state.adding:
            self.created_at = existing.created_at
        self.pk = 1
        super().save(*args, **kwargs)

    def delete(self, *args, **kwargs):
        # Keep the canonical settings row available; clear/edit it instead.
        return (0, {})

    def __str__(self):
        return self.academy_name
