from django.contrib import admin
from django.urls import path, include

# 로그인 (JWT)
from rest_framework_simplejwt.views import (
    TokenObtainPairView,
    TokenRefreshView,
)

urlpatterns = [
    path('admin/', admin.site.urls),
    path('api/users/', include('users.urls')),
    
    # 공고 관련 API
    # 결과 URL: http://127.0.0.1:8000/api/posts/
    path('api/posts/', include('posts.urls')),
    
    path('api/token/', TokenObtainPairView.as_view(), name='token_obtain_pair'),
    path('api/token/refresh/', TokenRefreshView.as_view(), name='token_refresh'),
]