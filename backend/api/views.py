from django.contrib.auth import authenticate, login, logout
from django.db.models import Count, Prefetch, Q
from django.db.models.deletion import ProtectedError
from django.http import JsonResponse
from django.middleware.csrf import get_token
from django.utils import timezone
from django.utils.decorators import method_decorator
from django.views.decorators.csrf import csrf_protect, ensure_csrf_cookie
from rest_framework import filters, generics, mixins, status, viewsets
from rest_framework.exceptions import APIException, ValidationError
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.permissions import AllowAny, IsAdminUser
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView

from achievements.models import Achievement
from academy.models import AcademySettings
from contact.models import ContactSubmission
from players.models import Player, PlayerCategory
from tournaments.models import Tournament
from .permissions import AdminModelViewPermissions, PublicReadAdminModelPermissions, can_view_unpublished
from .serializers import (
    AcademySettingsSerializer,
    AchievementSerializer,
    ContactSubmissionCreateSerializer,
    ContactSubmissionAdminSerializer,
    CurrentUserSerializer,
    LoginSerializer,
    PlayerCategorySerializer,
    PlayerDetailSerializer,
    PlayerSerializer,
    TournamentSerializer,
)


class RelatedRecordConflict(APIException):
    status_code = status.HTTP_409_CONFLICT
    default_detail = "This record is still referenced by other records. Reassign or remove those records first."
    default_code = "related_record_conflict"


class PlayerCategoryViewSet(viewsets.ModelViewSet):
    serializer_class = PlayerCategorySerializer
    permission_classes = (PublicReadAdminModelPermissions,)
    lookup_field = "slug"
    search_fields = ("name", "description")
    ordering_fields = ("name", "sort_order", "created_at")
    ordering = ("sort_order", "name")
    queryset = PlayerCategory.objects.all()

    def perform_destroy(self, instance):
        try:
            instance.delete()
        except ProtectedError as error:
            raise RelatedRecordConflict() from error

    def get_queryset(self):
        staff = can_view_unpublished(self.request.user, PlayerCategory)
        queryset = PlayerCategory.objects.annotate(
            public_player_count=Count("players", filter=Q(players__is_published=True))
        ).order_by("sort_order", "name")
        if not staff:
            queryset = queryset.filter(is_active=True)
        elif self.request.query_params.get("is_active") in ("true", "false"):
            queryset = queryset.filter(is_active=self.request.query_params["is_active"] == "true")
        return queryset


class PlayerViewSet(viewsets.ModelViewSet):
    permission_classes = (PublicReadAdminModelPermissions,)
    lookup_field = "slug"
    search_fields = ("full_name",)
    ordering_fields = ("full_name", "created_at")
    ordering = ("category__sort_order", "full_name", "pk")
    parser_classes = (JSONParser, FormParser, MultiPartParser)
    queryset = Player.objects.all()

    def perform_destroy(self, instance):
        try:
            instance.delete()
        except ProtectedError as error:
            raise RelatedRecordConflict() from error

    def get_queryset(self):
        staff = can_view_unpublished(self.request.user, Player)
        queryset = Player.objects.select_related("category")
        if not staff:
            queryset = queryset.filter(is_published=True, category__is_active=True)
        elif self.request.query_params.get("is_published") in ("true", "false"):
            queryset = queryset.filter(is_published=self.request.query_params["is_published"] == "true")
        category_slug = self.request.query_params.get("category")
        if category_slug:
            queryset = queryset.filter(category__slug=category_slug)
        discipline = self.request.query_params.get("playing_discipline")
        if discipline:
            queryset = queryset.filter(playing_discipline=discipline)
        if self.action == "retrieve":
            achievements = Achievement.objects.select_related("player").order_by("-created_at", "-pk")
            if not can_view_unpublished(self.request.user, Achievement):
                achievements = achievements.filter(is_published=True, player__is_published=True)
            queryset = queryset.prefetch_related(Prefetch("achievements", queryset=achievements))
        return queryset

    def get_serializer_class(self):
        if self.action == "retrieve":
            return PlayerDetailSerializer
        return PlayerSerializer


class AchievementViewSet(viewsets.ModelViewSet):
    serializer_class = AchievementSerializer
    permission_classes = (PublicReadAdminModelPermissions,)
    filter_backends = (filters.SearchFilter,)
    search_fields = ("title", "event_name")
    ordering = ("-created_at", "-pk")
    parser_classes = (JSONParser, FormParser, MultiPartParser)
    queryset = Achievement.objects.all()

    def get_queryset(self):
        staff = can_view_unpublished(self.request.user, Achievement)
        queryset = Achievement.objects.select_related("player", "player__category").order_by("-created_at", "-pk")
        if not staff:
            queryset = queryset.filter(is_published=True).filter(
                Q(player__isnull=True) | Q(player__is_published=True, player__category__is_active=True)
            )
        elif self.request.query_params.get("is_published") in ("true", "false"):
            queryset = queryset.filter(is_published=self.request.query_params["is_published"] == "true")
        player_slug = self.request.query_params.get("player")
        if player_slug:
            queryset = queryset.filter(player__slug=player_slug)
        year = self.request.query_params.get("year")
        if year:
            try:
                year_value = int(year)
            except ValueError:
                raise ValidationError({"year": "Enter a four-digit year."}) from None
            if year_value < 1 or year_value > 9999:
                raise ValidationError({"year": "Enter a valid year."})
            queryset = queryset.filter(achievement_date__year=year_value)
        position = self.request.query_params.get("position")
        if position:
            queryset = queryset.filter(position__icontains=position)
        return queryset


class TournamentViewSet(viewsets.ModelViewSet):
    serializer_class = TournamentSerializer
    permission_classes = (PublicReadAdminModelPermissions,)
    lookup_field = "slug"
    filter_backends = (filters.SearchFilter,)
    search_fields = ("name",)
    parser_classes = (JSONParser, FormParser, MultiPartParser)
    queryset = Tournament.objects.all()

    def get_queryset(self):
        staff = can_view_unpublished(self.request.user, Tournament)
        queryset = Tournament.objects.all().order_by("-created_at", "-pk")
        if not staff:
            queryset = queryset.filter(is_published=True)
        elif self.request.query_params.get("is_published") in ("true", "false"):
            queryset = queryset.filter(is_published=self.request.query_params["is_published"] == "true")
        status_filter = self.request.query_params.get("status")
        if status_filter:
            today = timezone.localdate()
            if status_filter == "cancelled":
                queryset = queryset.filter(is_cancelled=True)
            elif status_filter == "upcoming":
                queryset = queryset.filter(is_cancelled=False).filter(
                    Q(start_date__isnull=True) | Q(start_date__gt=today)
                )
            elif status_filter == "ongoing":
                queryset = queryset.filter(is_cancelled=False, start_date__lte=today, end_date__gte=today)
            elif status_filter == "completed":
                queryset = queryset.filter(is_cancelled=False, end_date__lt=today)
            else:
                raise ValidationError({"status": "Use upcoming, ongoing, completed or cancelled."})
        return queryset


class AcademySettingsAPIView(APIView):
    permission_classes = (PublicReadAdminModelPermissions,)
    parser_classes = (JSONParser, FormParser, MultiPartParser)
    queryset = AcademySettings.objects.all()

    def get(self, request):
        settings = AcademySettings.objects.first()
        if settings is None:
            return Response({"configured": False, "academy": None})
        return Response({"configured": True, "academy": AcademySettingsSerializer(settings, context={"request": request}).data})

    def post(self, request):
        if AcademySettings.objects.exists():
            return Response({"detail": "Academy settings already exist; use PUT or PATCH to update them."}, status=status.HTTP_409_CONFLICT)
        serializer = AcademySettingsSerializer(data=request.data, context={"request": request})
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response({"configured": True, "academy": serializer.data}, status=status.HTTP_201_CREATED)

    def put(self, request):
        return self._update(request, partial=False)

    def patch(self, request):
        return self._update(request, partial=True)

    def _update(self, request, partial):
        settings = AcademySettings.objects.first()
        if settings is None:
            return Response({"detail": "Academy settings have not been configured yet."}, status=status.HTTP_404_NOT_FOUND)
        serializer = AcademySettingsSerializer(settings, data=request.data, partial=partial, context={"request": request})
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response({"configured": True, "academy": serializer.data})


class ContactSubmissionAPIView(generics.GenericAPIView):
    serializer_class = ContactSubmissionCreateSerializer
    permission_classes = (AllowAny,)
    throttle_classes = (ScopedRateThrottle,)
    throttle_scope = "contact"
    queryset = ContactSubmission.objects.none()

    def post(self, request):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response({"detail": "Your message has been received."}, status=status.HTTP_201_CREATED)


class AdminContactSubmissionViewSet(
    mixins.ListModelMixin,
    mixins.RetrieveModelMixin,
    mixins.UpdateModelMixin,
    viewsets.GenericViewSet,
):
    """Permission-gated staff access to enquiries; the public POST stays separate."""

    serializer_class = ContactSubmissionAdminSerializer
    permission_classes = (AdminModelViewPermissions,)
    http_method_names = ("get", "head", "options", "patch")
    queryset = ContactSubmission.objects.all()
    filter_backends = (filters.SearchFilter, filters.OrderingFilter)
    search_fields = ("name", "email", "subject", "message")
    ordering_fields = ("created_at", "updated_at", "status")
    ordering = ("-created_at",)

    def get_queryset(self):
        queryset = super().get_queryset()
        status_filter = self.request.query_params.get("status")
        if status_filter:
            if status_filter not in ContactSubmission.Status.values:
                raise ValidationError({"status": "Use new, in_progress or resolved."})
            queryset = queryset.filter(status=status_filter)
        return queryset


class AdminDashboardAPIView(APIView):
    permission_classes = (IsAdminUser,)

    def get(self, request):
        def can_view(model):
            opts = model._meta
            return request.user.is_superuser or request.user.has_perm(
                f"{opts.app_label}.view_{opts.model_name}"
            ) or request.user.has_perm(f"{opts.app_label}.change_{opts.model_name}")

        def count_if_allowed(model, queryset):
            return queryset.count() if can_view(model) else None

        can_view_players = can_view(Player)
        can_view_achievements = can_view(Achievement)
        can_view_tournaments = can_view(Tournament)
        can_view_enquiries = can_view(ContactSubmission)
        today = timezone.localdate()
        return Response({
            "statistics": {
                "total_players": count_if_allowed(Player, Player.objects.all()),
                "published_players": count_if_allowed(Player, Player.objects.filter(is_published=True)),
                "categories": count_if_allowed(PlayerCategory, PlayerCategory.objects.all()),
                "achievements": count_if_allowed(Achievement, Achievement.objects.all()),
                "upcoming_tournaments": count_if_allowed(
                    Tournament, Tournament.objects.filter(is_cancelled=False, is_published=True, start_date__gt=today)
                ),
                "new_enquiries": count_if_allowed(ContactSubmission, ContactSubmission.objects.filter(status=ContactSubmission.Status.NEW)),
            },
            "recent_players": list(Player.objects.select_related("category").order_by("-created_at")[:5].values(
                "id", "full_name", "slug", "is_published", "created_at", "category__name"
            )) if can_view_players else [],
            "recent_achievements": list(Achievement.objects.select_related("player").order_by("-created_at", "-pk")[:5].values(
                "id", "title", "event_name", "player__full_name", "is_published"
            )) if can_view_achievements else [],
            "upcoming_tournaments": list(Tournament.objects.filter(
                is_cancelled=False, is_published=True, start_date__gte=today
            ).order_by("start_date")[:5].values("id", "name", "start_date", "venue")) if can_view_tournaments else [],
            "recent_enquiries": list(ContactSubmission.objects.order_by("-created_at")[:5].values(
                "id", "name", "subject", "status", "created_at"
            )) if can_view_enquiries else [],
        })


@ensure_csrf_cookie
def csrf_cookie(request):
    return JsonResponse({"csrf_token": get_token(request)})


@method_decorator(csrf_protect, name="dispatch")
class AdminLoginAPIView(APIView):
    authentication_classes = ()
    permission_classes = (AllowAny,)

    def post(self, request):
        serializer = LoginSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = authenticate(request, **serializer.validated_data)
        if user is None or not user.is_active or not user.is_staff:
            return Response({"detail": "Invalid username or password."}, status=status.HTTP_400_BAD_REQUEST)
        login(request, user)
        return Response({"user": CurrentUserSerializer(user).data})


class AdminLogoutAPIView(APIView):
    permission_classes = (IsAdminUser,)

    def post(self, request):
        logout(request)
        return Response({"detail": "Logged out."})


class CurrentAdminAPIView(APIView):
    permission_classes = (IsAdminUser,)

    def get(self, request):
        return Response(CurrentUserSerializer(request.user).data)
