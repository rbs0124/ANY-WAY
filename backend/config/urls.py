from django.contrib import admin
# path: URL 경로를 정의하는 함수
# include: 다른 앱의 urls.py 파일을 포함(위임)시키는 함수
from django.urls import path, include

# urlpatterns 리스트에 URL 패턴을 순서대로 정의합니다.
urlpatterns = [
    # 1. 관리자 페이지 URL
    # 'admin/' 경로로 들어오는 요청은 Django 관리자 페이지로 연결합니다.
    path('admin/', admin.site.urls),

    # 2. API URL 위임
    # users 앱의 API
    path('api/', include('users.api_urls')),
    # posts 앱의 API
    path('api/', include('posts.urls')),
    
    # 3. Users URL (feature/db 브랜치에서 추가된 경로)
    # "http://.../users/"로 시작하는 모든 주소는
    # 'users.urls' 파일(users.urls)이 관리하도록 넘긴다.
    path('users/', include('users.urls')),
]
