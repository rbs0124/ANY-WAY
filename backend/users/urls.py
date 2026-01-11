"""
Users App URL Configuration
"""

from django.urls import path
from rest_framework_simplejwt.views import TokenRefreshView

from .views import (
    # Authentication
    LoginView, SignupEmailSendView, SignupEmailVerifyView,
    SignupView, LogoutView,
    
    # User Management
    UserProfileView, UserDetailView, UserNotificationSettingsView,
    
    # Announcements
    AnnouncementListView, AnnouncementDetailView,
    MyAnnouncementsView, MyHostedAnnouncementsView,
    
    # Participants
    ParticipantJoinView, ParticipantLeaveView, ParticipantListView,
)

app_name = 'users'

urlpatterns = [
    # ================================
    # Authentication (인증)
    # ================================
    path('login/', LoginView.as_view(), name='login'),
    path('logout/', LogoutView.as_view(), name='logout'),
    path('token/refresh/', TokenRefreshView.as_view(), name='token_refresh'),
    
    # 회원가입 (3단계)
    path('signup/email/', SignupEmailSendView.as_view(), name='signup_email_send'),
    path('signup/email/verify/', SignupEmailVerifyView.as_view(), name='signup_email_verify'),
    path('signup/', SignupView.as_view(), name='signup'),
    
    # ================================
    # User Management (사용자 관리)
    # ================================
    
    # 프로필 관리
    path('profile/', UserProfileView.as_view(), name='user_profile'),  # 내 프로필 조회/수정
    path('profile/<int:uid>/', UserDetailView.as_view(), name='user_detail'),  # 다른 사용자 프로필 조회
    path('notification-settings/', UserNotificationSettingsView.as_view(), name='user-notification-settings'),
    
    # ================================
    # Announcements (공지사항)
    # ================================
    
    # 공지사항 목록/생성
    path('announcements/', AnnouncementListView.as_view(), name='announcement_list'),
    
    # 공지사항 상세/수정/삭제
    path('announcements/<int:announcement_id>/', AnnouncementDetailView.as_view(), name='announcement_detail'),
    
    # 내 공지사항
    path('my/announcements/', MyAnnouncementsView.as_view(), name='my_announcements'),
    path('my/announcements/hosted/', MyHostedAnnouncementsView.as_view(), name='my_hosted_announcements'),
    
    # ================================
    # Participants (참가자)
    # ================================
    
    # 참가 신청/취소
    path('announcements/<int:announcement_id>/join/', ParticipantJoinView.as_view(), name='participant_join'),
    path('announcements/<int:announcement_id>/leave/', ParticipantLeaveView.as_view(), name='participant_leave'),
    
    # 참가자 목록
    path('announcements/<int:announcement_id>/participants/', ParticipantListView.as_view(), name='participant_list'),
]
