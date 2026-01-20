from django.contrib import admin
from django.contrib.auth.admin import UserAdmin as BaseUserAdmin

from .models import PasswordResetCode, User
from posts.models import Announcement, Participant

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


# ================================
# Announcement Admin
# ================================

@admin.register(Announcement)
class AnnouncementAdmin(admin.ModelAdmin):
    """공지사항 관리자 페이지 설정"""

    # 목록 화면
    list_display = [
        'announcement_id', 'title', 'author_info', 'departure',
        'destination', 'departure_time', 'status_display',
        'current_members', 'max_members', 'created_at'
    ]

    # 검색
    search_fields = ['title', 'destination', 'departure', 'content', 'author__nickname']

    # 필터
    list_filter = ['status', 'departure_time', 'created_at']

    # 정렬
    ordering = ['-created_at']

    # 상세 페이지
    fieldsets = (
        ('작성자', {
            'fields': ('author',)
        }),
        ('기본 정보', {
            'fields': ('title', 'departure', 'destination', 'departure_time', 'content')
        }),
        ('인원 설정', {
            'fields': ('current_members', 'max_members', 'status')
        }),
        ('날짜', {
            'fields': ('created_at',)
        }),
    )

    readonly_fields = ['created_at', 'current_members']

    # 작성자 정보 표시
    def author_info(self, obj):
        return f"{obj.author.nickname} ({obj.author.email})"
    author_info.short_description = '작성자'

    # 상태 표시
    def status_display(self, obj):
        status_map = {0: '마감', 1: '모집중', 2: '인원마감'}
        return status_map.get(obj.status, '알수없음')
    status_display.short_description = '상태'

    # 관계 필드 최적화
    def get_queryset(self, request):
        queryset = super().get_queryset(request)
        return queryset.select_related('author')


# ================================
# Participant Admin
# ================================

@admin.register(Participant)
class ParticipantAdmin(admin.ModelAdmin):
    """참가자 관리자 페이지 설정"""
    
    # 목록 화면
    list_display = [
        'participant_id', 'user_info', 'announcement_info',
        'is_host'
    ]
    
    # 검색
    search_fields = [
        'user__email', 'user__nickname',
        'announcement__destination'
    ]
    
    # 필터
    list_filter = ['is_host']
    
    # 정렬
    ordering = ['-participant_id']
    
    # 상세 페이지
    fieldsets = (
        ('참가 정보', {
            'fields': ('user', 'announcement', 'is_host')
        }),
    )
    
    # 관계 필드 최적화
    def get_queryset(self, request):
        queryset = super().get_queryset(request)
        return queryset.select_related('user', 'announcement')
    
    # 사용자 정보 표시
    def user_info(self, obj):
        return f"{obj.user.nickname} ({obj.user.email})"
    user_info.short_description = '사용자'
    
    # 공지사항 정보 표시
    def announcement_info(self, obj):
        return f"{obj.announcement.destination} ({obj.announcement.departure_time})"
    announcement_info.short_description = '공지사항'


# Admin 사이트 커스터마이징
admin.site.site_header = "ANY-WAY 관리자"
admin.site.site_title = "ANY-WAY Admin"
admin.site.index_title = "관리자 대시보드"
