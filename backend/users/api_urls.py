from django.urls import path
from rest_framework_simplejwt.views import TokenRefreshView
from .api_views import (
    UserRegistrationView,
    user_login_view,
    UserProfileView,
    user_logout_view,
    user_info_view,
    api_health_check_view
)

app_name = 'users'

urlpatterns = [
    # API 상태 확인
    path('health/', api_health_check_view, name='api_health_check'),
    
    # 사용자 인증 관련
    path('register/', UserRegistrationView.as_view(), name='user_register'),
    path('login/', user_login_view, name='user_login'),
    path('logout/', user_logout_view, name='user_logout'),
    path('token/refresh/', TokenRefreshView.as_view(), name='token_refresh'),
    
    # 사용자 정보 관련
    path('profile/', UserProfileView.as_view(), name='user_profile'),
    path('info/', user_info_view, name='user_info'),
]
