from django.contrib import admin
from django.urls import path, include

from rest_framework_simplejwt.views import (
    TokenObtainPairView,
    TokenRefreshView,
)

urlpatterns = [
    path('admin/', admin.site.urls),

    path('api/users/', include('users.urls')),         # (필수 1) '설정' 간판
    path('api/notifications/', include('notifications.urls')), # (필수 2) '우체통' 간판
    path('api/posts/', include('posts.urls')),         # (필수 3) '공고' 간판

    path('api/token/', TokenObtainPairView.as_view(), name='token_obtain_pair'),
    path('api/token/refresh/', TokenRefreshView.as_view(), name='token_refresh'),
]