from django.contrib import admin
from django.urls import path, include

# 로그인 (JWT)
from rest_framework_simplejwt.views import (
    TokenObtainPairView,
    TokenRefreshView,
)

urlpatterns = [
    path('admin/', admin.site.urls),
    
    # 공고 관련 API
    path('api/', include('posts.urls')),
    path('api/posts/', include('posts.urls')),
    path('api/users/', include('users.urls')),
    path('api/settlements/', include('settlements.urls')),
    
    path('api/token/', TokenObtainPairView.as_view(), name='token_obtain_pair'),
    path('api/token/refresh/', TokenRefreshView.as_view(), name='token_refresh'),
]