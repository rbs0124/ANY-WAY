from datetime import timedelta

from django.conf import settings
from django.contrib.auth.models import AbstractUser, BaseUserManager
from django.db import models
from django.utils import timezone
from django.utils.translation import gettext_lazy as _


class UserManager(BaseUserManager):
    def create_user(self, email, password=None, **extra_fields):
        if not email:
            raise ValueError("The Email must be set")
        email = self.normalize_email(email)
        extra_fields.setdefault("is_active", True)
        user = self.model(email=email, **extra_fields)
        if password:
            user.set_password(password)
        user.save(using=self._db)
        return user

    def create_superuser(self, email, password=None, **extra_fields):
        extra_fields.setdefault("is_staff", True)
        extra_fields.setdefault("is_superuser", True)
        extra_fields.setdefault("auth", True)
        return self.create_user(email, password, **extra_fields)


class User(AbstractUser):
    username = None
    email = models.EmailField(_("email address"), unique=True)
    nickname = models.CharField(max_length=50, unique=True)

    # Frontend compatibility fields
    # 'auth' field from feature (likely for verification status or minimal auth)
    auth = models.BooleanField(default=False)

    # 'bell_bool' (Frontend naming) vs 'is_push_enabled' (HEAD naming)
    # We use bell_bool to satisfy frontend directly.
    bell_bool = models.BooleanField(default=True)
    # We can alias is_push_enabled to bell_bool if backend code uses it

    # 'bank_account' (Frontend naming) vs 'account_number' (HEAD naming)
    bank_account = models.CharField(max_length=100, blank=True, null=True)

    # Keep created_at for frontend? AbstractUser has date_joined.
    # Frontend expects created_at.
    created_at = models.DateTimeField(auto_now_add=True)

    USERNAME_FIELD = "email"
    REQUIRED_FIELDS = ["nickname"]

    objects = UserManager()

    class Meta:
        db_table = "users_user"
        indexes = [
            models.Index(fields=["email"], name="users_user_email_idx"),
            models.Index(fields=["nickname"], name="users_user_nickname_idx"),
        ]

    @property
    def uid(self):
        return self.id

    @property
    def is_push_enabled(self):
        return self.bell_bool

    @is_push_enabled.setter
    def is_push_enabled(self, value):
        self.bell_bool = value

    @property
    def account_number(self):
        return self.bank_account

    @account_number.setter
    def account_number(self, value):
        self.bank_account = value

    def __str__(self):
        return self.email


class PasswordResetCode(models.Model):
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="password_reset_codes",
    )
    code = models.CharField(max_length=6)
    created_at = models.DateTimeField(auto_now_add=True)
    verified = models.BooleanField(default=False)
    used = models.BooleanField(default=False)

    def is_expired(self, minutes: int) -> bool:
        return timezone.now() - self.created_at > timedelta(minutes=minutes)

    class Meta:
        db_table = "users_passwordresetcode"
        indexes = [
            models.Index(
                fields=["user", "-created_at"], 
                name="idx_prc_user_created"
            )
        ]

    def __str__(self) -> str:
        return f"PasswordResetCode(user={self.user}, code={self.code}, created_at={self.created_at})"


# ===============================
# UserNotificationSettings
# ===============================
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
    allow_system = models.BooleanField(default=True)

    class Meta:
        db_table = "users_usernotificationsettings"

    def __str__(self):
        return f"{self.user.email}'s Notification Settings"

class EmailVerification(models.Model):
    email = models.EmailField(verbose_name="이메일")
    code = models.CharField(max_length=6, verbose_name="인증코드")
    created_at = models.DateTimeField(auto_now_add=True, verbose_name="생성시간")
    is_verified = models.BooleanField(default=False, verbose_name="인증여부")

    def is_expired(self, minutes: int = 10) -> bool:
        return timezone.now() > self.created_at + timedelta(minutes=minutes)

    def __str__(self):
        return f"{self.email} - {self.code}"