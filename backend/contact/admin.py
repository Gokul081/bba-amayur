from django.contrib import admin

from .models import ContactSubmission


@admin.register(ContactSubmission)
class ContactSubmissionAdmin(admin.ModelAdmin):
    list_display = ("name", "email", "subject", "created_at", "status")
    list_filter = ("status", "created_at")
    search_fields = ("name", "email", "subject", "message")
    ordering = ("-created_at",)
    list_editable = ("status",)
    readonly_fields = ("name", "email", "subject", "message", "created_at", "updated_at")
    date_hierarchy = "created_at"
    fieldsets = (
        ("Enquiry", {"fields": ("name", "email", "subject", "message")}),
        ("Handling", {"fields": ("status", "created_at", "updated_at")}),
    )
