from django.contrib import admin
from django.contrib.auth.admin import UserAdmin as BaseUserAdmin

from .models import PasswordResetCode, User


@admin.register(User)
class UserAdmin(BaseUserAdmin):
    """User 모델을 관리자 페이지에서 관리하기 위한 설정.

    AbstractUser를 상속받은 커스텀 유저 모델이므로,
    username 대신 email을 사용하도록 설정들을 덮어씁니다.
    """

    ordering = ("email",)
    list_display = ("email", "nickname", "is_staff", "is_superuser")
    list_filter = ("is_staff", "is_superuser", "is_active", "groups")
    search_fields = ("email", "nickname")

    # 사용자 수정 화면 구성
    fieldsets = (
        (None, {"fields": ("email", "password")}),
        ("Personal info", {"fields": ("nickname",)}),
        (
            "Permissions",
            {
                "fields": (
                    "is_active",
                    "is_staff",
                    "is_superuser",
                    "groups",
                    "user_permissions",
                )
            },
        ),
        ("Important dates", {"fields": ("last_login", "date_joined")}),
    )

    # 사용자 추가 화면 구성
    add_fieldsets = (
        (
            None,
            {
                "classes": ("wide",),
                "fields": ("email", "nickname", "password"),
            },
        ),
    )


@admin.register(PasswordResetCode)
class PasswordResetCodeAdmin(admin.ModelAdmin):
    """관리자(admin)에서 PasswordResetCode를 보기 위한 설정.

    - list_display: 관리자 목록에 표시할 필드
    - list_filter: 사이드바 필터링 옵션
    - search_fields: 검색 가능한 필드
    """

    list_filter = ("verified", "used")
    search_fields = ("user__email", "code")
    # 인증 시도 횟수도 관리자에서 확인할 수 있게 함
    list_display = ("user", "code", "created_at", "verified", "used", "attempts")
