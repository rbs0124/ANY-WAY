from django.urls import path
from . import views

"""프로젝트의 URL 설정 모듈.

설명:
- `urlpatterns`에 경로를 등록하여 각 앱의 뷰와 URL을 연결합니다.
- 이 파일에서는 관리자(admin) 경로와 users 앱의 API 경로를 포함합니다.
"""

from django.conf import settings
from django.conf.urls.static import static
from django.contrib import admin
from django.http import HttpResponse
from django.urls import include, path

# JWT 토큰 뷰(imports)
from rest_framework_simplejwt.views import (
    TokenRefreshView,
)

from users.views import EmailTokenObtainPairView


def index(request):
    return HttpResponse("ANY-WAY API running")


# URL 패턴 등록
urlpatterns = [
    # 관리자 페이지
    path("admin/", admin.site.urls),
    # users 앱의 API 엔드포인트 모음
    path("api/users/", include("users.urls")),
    # support 앱의 API 엔드포인트 모음 (feature 브랜치에서 추가)
    path("api/support/", include("support.urls")),
    # settlements 앱의 API 엔드포인트 모음
    path("api/settlements/", include("settlements.urls")),
    # notifications 앱의 API 엔드포인트 모음
    path('api/notifications/', include('notifications.urls')), 
    # posts 앱의 API 엔드포인트 모음
    path('api/posts/', include('posts.urls')),         
    # JWT 토큰 발급/갱신 엔드포인트
    # - POST /api/token/  {"email": "..", "password": ".."} -> access/refresh 발급
    # - POST /api/token/refresh/ {"refresh": ".."} -> access 갱신
    path("api/token/", EmailTokenObtainPairView.as_view(), name="token_obtain_pair"),
    path("api/token/refresh/", TokenRefreshView.as_view(), name="token_refresh"),
    # Root landing page (간단한 상태 응답)
    # GET / -> 200 OK (간단한 텍스트 응답)
    path("", index),
]

if settings.DEBUG:
    urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
