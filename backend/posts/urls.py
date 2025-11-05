# app/urls.py

from django.contrib import admin
from django.urls import path, include
from .views import (
    TaxiPostListView,             # 1. 목록 조회 뷰
    TaxiPostCreateView,           # 2. 등록 뷰
    TaxiPostDetailUpdateDeleteView  # 3. 상세/수정/삭제 뷰
)

# urlpatterns 리스트에 URL 패턴을 등록
urlpatterns = [
    
    # 1. 공고 목록 조회 (GET 요청)
    # (GET) http://127.0.0.1:8000/api/posts/
    # name='taxipost-list': 이 URL 패턴의 별명
    path('posts/', TaxiPostListView.as_view(), name='taxipost-list'), 
    
    # 2. 공고 등록 (POST 요청)
    # (POST) http://127.0.0.1:8000/api/posts/register/
    path('posts/register/', TaxiPostCreateView.as_view(), name='taxipost-create'),
    
    # 3. 공고 상세/수정/삭제 (GET, PATCH, DELETE 요청)
    # (GET, PATCH, DELETE) http://127.0.0.1:8000/api/posts/10/ (예: 10번 게시글)
    # <int:pk>: URL의 이 부분이 정수(int)이고, pk라는 변수명으로 뷰에 전달됨
    path('posts/<int:pk>/', TaxiPostDetailUpdateDeleteView.as_view(), name='taxipost-detail-update-delete'),
]