from django.urls import path
from .views import LoginView #users/views.py에 만든 LoginView를 가져옴

urlpatterns = [
    #앱이 "http://.../users/login"주소로 POST요청을 보내면,
    #LoginView가 처리하도록 연결
    path('login/', LoginView.as_view()), # (경로 끝에 /를 붙이는 것이 Django 표준)
]