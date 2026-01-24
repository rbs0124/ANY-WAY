from django.contrib import admin
from django.contrib.auth.admin import UserAdmin

from .models import PasswordResetCode, User, UserNotificationSettings


@admin.register(User)
class CustomUserAdmin(UserAdmin):
    list_display = ("email", "nickname", "id", "is_staff")
    search_fields = ("email", "nickname")
    ordering = ("email",)

    # Custom fields in fieldsets
    fieldsets = UserAdmin.fieldsets + (
        (None, {"fields": ("nickname", "auth", "bell_bool", "bank_account")}),
    )
    add_fieldsets = UserAdmin.add_fieldsets + (
        (None, {"fields": ("nickname", "auth", "bell_bool", "bank_account")}),
    )


@admin.register(PasswordResetCode)
class PasswordResetCodeAdmin(admin.ModelAdmin):
    list_display = ("user", "code", "created_at")


@admin.register(UserNotificationSettings)
class UserNotificationSettingsAdmin(admin.ModelAdmin):
    list_display = ("user",)
