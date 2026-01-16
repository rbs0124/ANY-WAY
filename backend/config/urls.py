from django.contrib import admin
from django.urls import path, include
from rest_framework_simplejwt.views import (
    TokenObtainPairView,
    TokenRefreshView,
)

urlpatterns = [
    path('admin/', admin.site.urls),
    path("api/users/", include("users.urls")),
    path("api/notifications/", include("notifications.urls")),
    path("api/posts/", include("posts.urls")),

    # "http://.../api/settlements/" 로 시작하는 모든 주소는
    # settlements/urls.py 파일이 알아서 처리하도록 위임
    path('api/settlements/', include('settlements.urls')),

    path("api/token/", TokenObtainPairView.as_view(), name="token_obtain_pair"),
    path("api/token/refresh/", TokenRefreshView.as_view(), name="token_refresh"),
]
