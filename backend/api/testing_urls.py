"""URL configuration used to exercise real media files in the API test client."""
from django.conf import settings
from django.urls import include, path, re_path
from django.views.static import serve


def serve_test_media(request, path):
    return serve(request, path, document_root=settings.MEDIA_ROOT)


urlpatterns = [
    path("api/v1/", include("api.urls")),
    re_path(r"^media/(?P<path>.*)$", serve_test_media),
]
