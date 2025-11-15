from django.urls import path
# ... (기존 path들) ...
from .views import UserNotificationSettingsView # (import 추가)

urlpatterns = [
    # ... (기존 path('login/', ...), path('register/', ...))
    
    # "GET /api/users/notification-settings/" -> 내 설정 '보기'
    # "PATCH /api/users/notification-settings/" -> 내 설정 '수정'
    path(
        'notification-settings/', 
        UserNotificationSettingsView.as_view(), 
        name='user-notification-settings'
    ),
]