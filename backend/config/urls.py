"""
URL configuration for config project.

The `urlpatterns` list routes URLs to views. For more information please see:
    https://docs.djangoproject.com/en/5.2/topics/http/urls/
Examples:
Function views
    1. Add an import:  from my_app import views
    2. Add a URL to urlpatterns:  path('', views.home, name='home')
Class-based views
    1. Add an import:  from other_app.views import Home
    2. Add a URL to urlpatterns:  path('', Home.as_view(), name='home')
Including another URLconf
    1. Import the include() function: from django.urls import include, path
    2. Add a URL to urlpatterns:  path('blog/', include('blog.urls'))
"""
from django.contrib import admin
from django.http import HttpResponse
from django.urls import include, path

# --------------------------------------------------------
# [수정 1] JWT 토큰 관련 라이브러리 임포트
# --------------------------------------------------------
from rest_framework_simplejwt.views import TokenRefreshView

# --------------------------------------------------------
# [수정 2] 커스텀 로그인 뷰 임포트
# 'users' 앱의 views.py에 EmailTokenObtainPairView가 있다고 가정합니다.
# 만약 에러가 난다면 users/views.py 파일을 확인해야 합니다.
# --------------------------------------------------------
try:
    from users.views import EmailTokenObtainPairView
except ImportError:
    # 만약 백엔드 팀원이 아직 뷰를 안 만들었거나 경로가 다르면, 
    # 임시로 기본 뷰를 사용하여 서버가 꺼지는 것을 막습니다.
    from rest_framework_simplejwt.views import TokenObtainPairView as EmailTokenObtainPairView

# --------------------------------------------------------
# [수정 3] index 함수 정의 (루트 페이지 접속 시 404 방지용)
# --------------------------------------------------------
def index(request):
    return HttpResponse("Hello! Backend Server is running correctly.")

urlpatterns = [
    # 관리자 페이지
    path("admin/", admin.site.urls),
    # users 앱의 API 엔드포인트 모음
    path("api/users/", include("users.urls")),
    # support 앱의 API 엔드포인트 모음
    path("api/support/", include("support.urls")),
    # settlements 앱의 API 엔드포인트 모음
    path("api/settlements/", include("settlements.urls")),
    # notifications 앱의 API 엔드포인트 모음
    path("api/notifications/", include("notifications.urls")),
    # posts 앱의 API 엔드포인트 모음
    path("api/posts/", include("posts.urls")),
    # JWT 토큰 발급/갱신 엔드포인트
    # - POST /api/token/  {"email": "..", "password": ".."} -> access/refresh 발급
    # - POST /api/token/refresh/ {"refresh": ".."} -> access 갱신
    path("api/token/", EmailTokenObtainPairView.as_view(), name="token_obtain_pair"),
    path("api/token/refresh/", TokenRefreshView.as_view(), name="token_refresh"),
    # Root landing page
    path("", index),
]
