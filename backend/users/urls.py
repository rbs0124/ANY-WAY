from django.urls import path
from .views import UserNotificationSettingsView
from rest_framework_simplejwt.views import (
    TokenObtainPairView,
    TokenRefreshView,
)

urlpatterns = [
    # 로그인
    path('login/', TokenObtainPairView.as_view(), name='login'),
    
    # 토큰 갱신
    path('refresh/', TokenRefreshView.as_view(), name='token_refresh'),
    
    # 알림 설정
    path('notification-settings/', UserNotificationSettingsView.as_view(), name='user-notification-settings'),
]