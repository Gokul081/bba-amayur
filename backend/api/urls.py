from django.urls import include, path
from rest_framework.routers import DefaultRouter

from health.views import health_check
from .views import (
    AdminContactSubmissionViewSet,
    AdminDashboardAPIView,
    AcademySettingsAPIView,
    AchievementViewSet,
    AdminLoginAPIView,
    AdminLogoutAPIView,
    ContactSubmissionAPIView,
    CurrentAdminAPIView,
    PlayerCategoryViewSet,
    PlayerViewSet,
    TournamentViewSet,
    csrf_cookie,
)

router = DefaultRouter()
router.register("categories", PlayerCategoryViewSet, basename="category")
router.register("players", PlayerViewSet, basename="player")
router.register("achievements", AchievementViewSet, basename="achievement")
router.register("tournaments", TournamentViewSet, basename="tournament")
router.register("admin/enquiries", AdminContactSubmissionViewSet, basename="admin-enquiry")

urlpatterns = [
    path("health/", health_check, name="api-health"),
    path("", include(router.urls)),
    path("academy/", AcademySettingsAPIView.as_view(), name="academy-settings"),
    path("admin/dashboard/", AdminDashboardAPIView.as_view(), name="admin-dashboard"),
    path("contact/", ContactSubmissionAPIView.as_view(), name="contact-submission-create"),
    path("auth/csrf/", csrf_cookie, name="auth-csrf"),
    path("auth/login/", AdminLoginAPIView.as_view(), name="auth-login"),
    path("auth/logout/", AdminLogoutAPIView.as_view(), name="auth-logout"),
    path("auth/me/", CurrentAdminAPIView.as_view(), name="auth-current-user"),
]
