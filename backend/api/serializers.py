from rest_framework import serializers

from achievements.models import Achievement
from academy.models import AcademySettings
from config.validators import validate_academy_image
from contact.models import ContactSubmission
from players.models import Player, PlayerCategory
from tournaments.models import Tournament


def absolute_file_url(field_file, request):
    if not field_file:
        return None
    url = field_file.url
    return request.build_absolute_uri(url) if request else url


class PlayerCategorySerializer(serializers.ModelSerializer):
    public_player_count = serializers.IntegerField(read_only=True, required=False)

    class Meta:
        model = PlayerCategory
        fields = ("id", "name", "slug", "description", "is_active", "sort_order", "public_player_count", "created_at", "updated_at")
        read_only_fields = ("id", "public_player_count", "created_at", "updated_at")


class PlayerSummarySerializer(serializers.ModelSerializer):
    profile_image = serializers.SerializerMethodField()

    class Meta:
        model = Player
        fields = ("id", "full_name", "slug", "profile_image")

    def get_profile_image(self, obj):
        return absolute_file_url(obj.profile_image, self.context.get("request"))


class AchievementSerializer(serializers.ModelSerializer):
    player = PlayerSummarySerializer(read_only=True)
    player_id = serializers.PrimaryKeyRelatedField(
        source="player", queryset=Player.objects.all(), write_only=True, required=False, allow_null=True
    )
    event_name = serializers.CharField(required=True, allow_blank=False, max_length=200)

    class Meta:
        model = Achievement
        fields = (
            "id", "player", "player_id", "title", "event_name", "position", "achievement_date",
            "description", "image", "is_published", "sort_order", "created_at", "updated_at",
        )
        read_only_fields = ("id", "created_at", "updated_at")

    def create(self, validated_data):
        if not validated_data.get("title"):
            validated_data["title"] = validated_data["event_name"]
        return super().create(validated_data)

class PlayerSerializer(serializers.ModelSerializer):
    category = PlayerCategorySerializer(read_only=True)
    category_id = serializers.PrimaryKeyRelatedField(source="category", queryset=PlayerCategory.objects.all(), write_only=True)

    class Meta:
        model = Player
        fields = (
            "id", "full_name", "slug", "category", "category_id", "profile_image",
            "playing_discipline", "is_published", "created_at", "updated_at",
        )
        read_only_fields = ("id", "created_at", "updated_at")

class PlayerDetailSerializer(PlayerSerializer):
    achievements = AchievementSerializer(many=True, read_only=True)

    class Meta(PlayerSerializer.Meta):
        fields = PlayerSerializer.Meta.fields + ("achievements",)


class TournamentSerializer(serializers.ModelSerializer):
    event_status = serializers.CharField(read_only=True)
    is_published = serializers.BooleanField(required=False)

    class Meta:
        model = Tournament
        fields = (
            "id", "name", "slug", "description", "venue", "location", "start_date", "end_date",
            "registration_deadline", "registration_url", "poster", "is_cancelled", "is_published",
            "event_status", "created_at", "updated_at",
        )
        read_only_fields = ("id", "event_status", "created_at", "updated_at")

    def validate(self, attrs):
        instance = getattr(self, "instance", None)
        start_date = attrs.get("start_date", getattr(instance, "start_date", None))
        end_date = attrs.get("end_date", getattr(instance, "end_date", None))
        registration_deadline = attrs.get("registration_deadline", getattr(instance, "registration_deadline", None))
        errors = {}
        if start_date and end_date and end_date < start_date:
            errors["end_date"] = "End date cannot be earlier than the start date."
        if registration_deadline and start_date and registration_deadline > start_date:
            errors["registration_deadline"] = "Registration deadline cannot be after the tournament start date."
        if errors:
            raise serializers.ValidationError(errors)
        return attrs

    def create(self, validated_data):
        # New simplified admin form does not expose publication state. Keep an
        # explicitly supplied value intact for API clients, while publishing
        # newly created admin records by default.
        if "is_published" not in self.initial_data:
            validated_data["is_published"] = True
        return super().create(validated_data)


class AcademySettingsSerializer(serializers.ModelSerializer):
    """Fields configured for public academy information only."""

    hero_image = serializers.ImageField(required=False, allow_null=True, validators=[validate_academy_image])

    class Meta:
        model = AcademySettings
        fields = (
            "academy_name", "tagline", "about_description", "hero_image", "contact_number", "contact_email", "address",
            "location_url", "instagram_url", "facebook_url", "youtube_url", "whatsapp_number",
        )


class ContactSubmissionCreateSerializer(serializers.ModelSerializer):
    class Meta:
        model = ContactSubmission
        fields = ("name", "email", "subject", "message")

    def validate_name(self, value):
        value = value.strip()
        if not value:
            raise serializers.ValidationError("Enter your name.")
        return value


class ContactSubmissionAdminSerializer(serializers.ModelSerializer):
    class Meta:
        model = ContactSubmission
        fields = ("id", "name", "email", "subject", "message", "status", "created_at", "updated_at")
        read_only_fields = ("id", "name", "email", "subject", "message", "created_at", "updated_at")


class LoginSerializer(serializers.Serializer):
    username = serializers.CharField()
    password = serializers.CharField(trim_whitespace=False, write_only=True)


class CurrentUserSerializer(serializers.Serializer):
    id = serializers.IntegerField(source="pk")
    username = serializers.CharField()
    email = serializers.EmailField(allow_blank=True)
    first_name = serializers.CharField(allow_blank=True)
    last_name = serializers.CharField(allow_blank=True)


