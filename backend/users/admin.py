from django.contrib import admin

from .models import PasswordResetCode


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
