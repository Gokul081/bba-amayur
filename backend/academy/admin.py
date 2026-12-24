from django.contrib import admin, messages
from django.shortcuts import redirect
from django.urls import reverse

from .models import AcademySettings


@admin.register(AcademySettings)
class AcademySettingsAdmin(admin.ModelAdmin):
    list_display = ("academy_name", "contact_email", "updated_at")
    readonly_fields = ("created_at", "updated_at")
    fieldsets = (
        ("Public identity", {"fields": ("academy_name", "tagline", "about_description", "hero_image")}),
        ("Contact details", {"fields": ("contact_number", "contact_email", "whatsapp_number", "address", "location_url")}),
        ("Social profiles", {"fields": ("instagram_url", "facebook_url", "youtube_url")}),
        ("Record details", {"fields": ("created_at", "updated_at")}),
    )

    def has_add_permission(self, request):
        return not AcademySettings.objects.exists() and super().has_add_permission(request)

    def has_delete_permission(self, request, obj=None):
        return False

    def changelist_view(self, request, extra_context=None):
        current = AcademySettings.objects.first()
        if current:
            self.message_user(request, "Edit the single academy settings record here.", level=messages.INFO)
            return redirect(reverse("admin:academy_academysettings_change", args=(current.pk,)))
        return super().changelist_view(request, extra_context)
