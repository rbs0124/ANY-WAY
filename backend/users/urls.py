from django.urls import path
from rest_framework_simplejwt.views import (
    TokenObtainPairView,
    TokenRefreshView,
)

urlpatterns = [
    # 로그인 (ID/PW 보내면 토큰 줌)
    # 주소: /api/users/login/
    path('login/', TokenObtainPairView.as_view(), name='login'),
    
    # 토큰 갱신
    # 주소: /api/users/refresh/
    path('refresh/', TokenRefreshView.as_view(), name='token_refresh'),
]