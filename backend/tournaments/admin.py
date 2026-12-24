from django.contrib import admin
from django.utils.html import format_html

from .models import Tournament


@admin.register(Tournament)
class TournamentAdmin(admin.ModelAdmin):
    list_display = ("poster_preview", "name", "created_at")
    list_filter = ("is_published", "is_cancelled")
    search_fields = ("name", "venue", "location")
    ordering = ("-created_at", "-pk")
    readonly_fields = ("event_status", "poster_preview", "created_at", "updated_at")
    prepopulated_fields = {"slug": ("name",)}
    fieldsets = (
        (None, {"fields": ("name", "slug", "description", "is_published", "is_cancelled")}),
        ("Schedule and location", {"fields": ("venue", "location", "start_date", "end_date")}),
        ("Registration", {"fields": ("registration_deadline", "registration_url")}),
        ("Poster", {"fields": ("poster", "poster_preview")}),
        ("Record details", {"fields": ("event_status", "created_at", "updated_at")}),
    )

    @admin.display(description="Date status")
    def event_status(self, obj):
        return obj.event_status if obj else "Saved dates determine this value"

    @admin.display(description="Poster")
    def poster_preview(self, obj):
        if obj and obj.poster:
            return format_html('<img src="{}" alt="" style="max-height:110px;max-width:160px;object-fit:contain;object-position:center;background:#202127;border-radius:0">', obj.poster.url)
        return "—"
