from django.contrib.auth import get_user_model
from rest_framework import serializers

from .models import UserNotificationSettings

User = get_user_model()


class UserSerializer(serializers.ModelSerializer):
    uid = serializers.IntegerField(source="id", read_only=True)

    class Meta:
        model = User
        fields = [
            "uid",
            "email",
            "nickname",
            "auth",
            "bell_bool",
            "bank_account",
            "created_at",
        ]
        read_only_fields = ["uid", "created_at"]


class UserDetailSerializer(serializers.ModelSerializer):
    uid = serializers.IntegerField(source="id", read_only=True)
    participation_count = serializers.SerializerMethodField()
    host_count = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = [
            "uid",
            "email",
            "nickname",
            "auth",
            "bell_bool",
            "bank_account",
            "created_at",
            "participation_count",
            "host_count",
        ]
        read_only_fields = ["uid", "email", "created_at"]

    def get_participation_count(self, obj):
        if hasattr(obj, "joined_posts"):
            return obj.joined_posts.count()
        return 0

    def get_host_count(self, obj):
        if hasattr(obj, "my_posts"):
            return obj.my_posts.count()
        return 0


class UserRegistrationSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, min_length=8, max_length=12)

    class Meta:
        model = User
        fields = ["email", "password", "nickname"]

    def create(self, validated_data):
        user = User.objects.create_user(
            email=validated_data["email"],
            password=validated_data["password"],
            nickname=validated_data["nickname"],
        )


class EmailSerializer(serializers.Serializer):
    email = serializers.EmailField()


class VerifySerializer(serializers.Serializer):
    email = serializers.EmailField()
    code = serializers.CharField(max_length=6)


# Alias for compatibility if needed
SignupCodeVerifySerializer = VerifySerializer


class ConfirmPasswordSerializer(serializers.Serializer):
    email = serializers.EmailField()
    new_password = serializers.CharField(min_length=8, max_length=12)


class AccountDeleteSerializer(serializers.Serializer):
    password = serializers.CharField()


class VerifyCurrentPasswordSerializer(serializers.Serializer):
    current_password = serializers.CharField(required=True, allow_blank=False)


class ChangePasswordSerializer(serializers.Serializer):
    current_password = serializers.CharField(required=True, allow_blank=False)
    new_password = serializers.CharField(min_length=8, max_length=12)
    new_password_confirm = serializers.CharField(min_length=8, max_length=12)

    def validate(self, attrs):
        if attrs["new_password"] != attrs["new_password_confirm"]:
            raise serializers.ValidationError(
                {"detail": "비밀번호 조건을 확인해 주세요."}
            )
        return attrs


class UserNotificationSettingsSerializer(serializers.ModelSerializer):
    class Meta:
        model = UserNotificationSettings
        fields = [
            "allow_chat_messages",
            "allow_joins_leaves",
            "allow_departure",
            "allow_payment",
            "allow_system",
        ]
