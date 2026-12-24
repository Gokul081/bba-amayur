from django.contrib import admin
from django.utils.html import format_html

from .models import Achievement


@admin.register(Achievement)
class AchievementAdmin(admin.ModelAdmin):
    list_display = ("event_name", "player", "is_published", "sort_order", "image_preview")
    list_filter = ("player", "is_published")
    search_fields = ("title", "event_name", "player__full_name", "position")
    ordering = ("-created_at", "-pk")
    list_editable = ("is_published", "sort_order")
    readonly_fields = ("image_preview", "created_at", "updated_at")

    @admin.display(description="Photo")
    def image_preview(self, obj):
        if obj and obj.image:
            return format_html('<img src="{}" alt="" style="max-height:90px;max-width:120px;object-fit:contain;object-position:center;background:#202127;border-radius:0">', obj.image.url)
        return "—"
