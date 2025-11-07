from django.contrib import admin
from .models import User, Announcement, Participant


# ================================
# User Admin
# ================================

@admin.register(User)
class UserAdmin(admin.ModelAdmin):
    """사용자 관리자 페이지 설정"""
    
    # 목록 화면에 표시될 필드
    list_display = ['uid', 'email', 'nickname', 'auth', 'bell_bool', 'created_at']
    
    # 검색 가능한 필드
    search_fields = ['email', 'nickname']
    
    # 필터 옵션 (DB에 실제로 있는 필드만)
    list_filter = ['auth', 'bell_bool', 'created_at']
    
    # 정렬 기준
    ordering = ['-created_at']
    
    # 상세 페이지 필드 구성
    fieldsets = (
        ('기본 정보', {
            'fields': ('email', 'nickname', 'password')
        }),
        ('계정 정보', {
            'fields': ('auth', 'bell_bool', 'bank_account')
        }),
        ('날짜 정보', {
            'fields': ('created_at',)
        }),
    )
    
    # 새 유저 생성 시 필드
    add_fieldsets = (
        (None, {
            'classes': ('wide',),
            'fields': ('email', 'nickname', 'password', 'auth', 'bell_bool'),
        }),
    )
    
    # 읽기 전용 필드
    readonly_fields = ['created_at']
    
    # 비밀번호 필드 처리
    def save_model(self, request, obj, form, change):
        if not change:  # 새로 생성하는 경우
            obj.set_password(form.cleaned_data['password'])
        super().save_model(request, obj, form, change)


# ================================
# Announcement Admin
# ================================

@admin.register(Announcement)
class AnnouncementAdmin(admin.ModelAdmin):
    """공지사항 관리자 페이지 설정"""
    
    # 목록 화면
    list_display = [
        'announcement_id', 'destination', 'departure_time',
        'capacity', 'participant_count', 'is_active', 'created_at'
    ]
    
    # 검색
    search_fields = ['destination', 'content']
    
    # 필터
    list_filter = ['is_active', 'departure_time', 'created_at']
    
    # 정렬
    ordering = ['-created_at']
    
    # 상세 페이지
    fieldsets = (
        ('기본 정보', {
            'fields': ('destination', 'departure_time', 'content')
        }),
        ('설정', {
            'fields': ('capacity', 'is_active')
        }),
        ('날짜', {
            'fields': ('created_at',)
        }),
    )
    
    readonly_fields = ['created_at']
    
    # 참가자 수 표시
    def participant_count(self, obj):
        return obj.participants.count()
    participant_count.short_description = '참가자 수'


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
