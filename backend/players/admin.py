from django.contrib import admin
from django.utils.html import format_html

from .models import Player, PlayerCategory


@admin.register(PlayerCategory)
class PlayerCategoryAdmin(admin.ModelAdmin):
    list_display = ("name", "player_count", "is_active", "sort_order", "updated_at")
    list_filter = ("is_active",)
    search_fields = ("name", "description")
    ordering = ("sort_order", "name")
    list_editable = ("is_active", "sort_order")
    readonly_fields = ("created_at", "updated_at")

    @admin.display(description="Players", ordering="name")
    def player_count(self, obj):
        return obj.players.count()


@admin.register(Player)
class PlayerAdmin(admin.ModelAdmin):
    list_display = ("full_name", "category", "playing_discipline", "is_published", "image_preview")
    list_filter = ("category", "playing_discipline", "is_published")
    search_fields = ("full_name", "category__name")
    ordering = ("category__sort_order", "full_name", "pk")
    list_editable = ("is_published",)
    readonly_fields = ("image_preview", "created_at", "updated_at")
    prepopulated_fields = {"slug": ("full_name",)}
    exclude = ("biography", "sort_order")

    @admin.display(description="Photo")
    def image_preview(self, obj):
        if obj and obj.profile_image:
            return format_html('<img src="{}" alt="" style="max-height:90px;max-width:120px;object-fit:contain;object-position:center;background:#202127;border-radius:0">', obj.profile_image.url)
        return "—"
