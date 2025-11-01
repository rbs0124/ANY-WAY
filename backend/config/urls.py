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
    # 'api/'로 시작하는 모든 URL 요청은 (예: /api/posts/, /api/users/ 등)
    # 'posts' 앱 내부의 'urls.py' 파일에서 처리하도록 위임(include)합니다.
    # 이렇게 하면 각 앱이 자신의 URL을 독립적으로 관리할 수 있습니다. (앱별 라우팅)
    path('api/', include('posts.urls')),

    # (참고) 만약 'users' 앱도 별도의 API를 가진다면 아래처럼 추가할 수 있습니다.
    # path('api/users/', include('users.urls')),
]