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
from django.urls import path, include #1. include를 import한다.

urlpatterns = [
    path('admin/', admin.site.urls),

    # API URL 위임
    # users 앱의 API
    path('api/', include('users.api_urls')),
    # posts 앱의 API
    path('api/', include('posts.urls')),
    
    # Users URL (feature/db 브랜치에서 추가된 경로)
    # "http://.../users/"로 시작하는 모든 주소는
    # 'users.urls' 파일(users.urls)이 관리하도록 넘긴다.
    path('users/', include('users.urls')),
]
