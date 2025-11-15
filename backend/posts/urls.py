from django.urls import path
from . import views

urlpatterns = [
    # 1. '목록' (GET) API: " /api/posts/ "
    path('', views.PostListView.as_view(), name='post-list'),
    
    # 2. '등록' (POST) API: " /api/posts/create/ "
    path('create/', views.PostCreateView.as_view(), name='post-create'),
]