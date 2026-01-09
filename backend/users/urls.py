from django.urls import path
from . import views

urlpatterns = [
    # 127.0.0.1:8000/api/users/login/ 주소를 받으면 views.py의 login 함수 실행
    path('login/', views.login, name='login'),

    path('signup/', views.signup, name='signup'),
]