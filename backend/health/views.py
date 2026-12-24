from django.http import JsonResponse


def health_check(request):
    """Report that the Django HTTP application is responding."""
    return JsonResponse({"status": "ok", "service": "bba-amayur-api"})
