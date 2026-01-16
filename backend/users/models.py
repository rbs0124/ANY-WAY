from datetime import datetime, timedelta
from typing import ClassVar, cast

from django.conf import settings
from django.contrib.auth.models import AbstractUser, BaseUserManager
from django.db import models
from django.utils import timezone


# UserManager (유저 생성 관리자)
class UserManager(BaseUserManager):
    def create_user(self, email, password=None, **extra_fields):
        if not email:
            raise ValueError("The Email must be set")
        email = self.normalize_email(email)
        nickname = email.split("@")[0]
        extra_fields.setdefault("nickname", nickname)
        user = self.model(email=email, **extra_fields)
        user.set_password(password)
        user.save(using=self._db)
        return user

    def create_superuser(self, email, password=None, **extra_fields):
        extra_fields.setdefault("is_staff", True)
        extra_fields.setdefault("is_superuser", True)
        extra_fields.setdefault("is_active", True)

        if extra_fields.get("is_staff") is not True:
            raise ValueError("Superuser must have is_staff=True.")
        if extra_fields.get("is_superuser") is not True:
            raise ValueError("Superuser must have is_superuser=True.")

        return self.create_user(email, password, **extra_fields)


# Custom User model
class User(AbstractUser):
    username = None
    email = models.EmailField(unique=True)
    nickname = models.CharField(max_length=50, unique=True)
    account_number = models.CharField(max_length=255, blank=True, null=True)
    is_push_enabled = models.BooleanField(default=False)

    USERNAME_FIELD = "email"
    REQUIRED_FIELDS = ["nickname"]

    objects = UserManager()

    class Meta:
        db_table = "users_user"
        indexes = [
            models.Index(fields=["email"], name="users_user_email_idx"),
            models.Index(fields=["nickname"], name="users_user_nickname_idx"),
            models.Index(fields=["is_active"], name="users_user_is_active_idx"),
        ]

    def __str__(self):
        return self.email


class PasswordResetCode(models.Model):
    """비밀번호 재설정을 위한 일회성 인증코드 모델."""

    objects: ClassVar[models.Manager] = models.Manager()

    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE)
    code = models.CharField(max_length=6)
    created_at = models.DateTimeField(auto_now_add=True)
    verified = models.BooleanField(default=False)
    used = models.BooleanField(default=False)
    attempts = models.IntegerField(default=0)

    class Meta:
        db_table = "users_passwordresetcode"
        indexes = [
            models.Index(
                fields=["user", "-created_at"],
                name="users_passwordresetcode_user_created_idx",
            )
        ]

    def is_expired(self, expiry_minutes: int = 5) -> bool:
        created = cast(datetime, self.created_at)
        return timezone.now() > created + timedelta(minutes=expiry_minutes)

    def __str__(self) -> str:
        return f"PasswordResetCode(user={self.user}, code={self.code}, created_at={self.created_at})"


class UserNotificationSettings(models.Model):
    """유저의 알림 설정을 저장하는 모델."""

    user = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="notification_settings",
    )

    allow_chat_messages = models.BooleanField(default=True)
    allow_joins_leaves = models.BooleanField(default=True)
    allow_departure = models.BooleanField(default=True)
    allow_payment = models.BooleanField(default=True)

    class Meta:
        db_table = "users_usernotificationsettings"

    def __str__(self):
        return f"{self.user.email}'s Notification Settings"
