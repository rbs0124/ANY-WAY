from django.urls import path
from .views import (
    TaxiPostListView,               # 목록 조회
    TaxiPostCreateView,             # 등록
    TaxiPostDetailUpdateDeleteView, # 상세/수정/삭제
    TaxiPostJoinView,               # 참여
    TaxiPostLeaveView,              # 이탈
    TaxiPostRequestPaymentView      # 입금 요청
)

urlpatterns = [
    # 1. 공고 목록 조회 (GET)
    # 주소: /api/posts/
    path('', TaxiPostListView.as_view(), name='taxipost-list'),
    
    # 2. 공고 등록 (POST)
    # 주소: /api/posts/create/
    path('create/', TaxiPostCreateView.as_view(), name='taxipost-create'),
    
    # 3. 공고 상세/수정/삭제 (GET, PATCH, DELETE)
    # 주소: /api/posts/1/
    path('<int:pk>/', TaxiPostDetailUpdateDeleteView.as_view(), name='taxipost-detail-update-delete'),

    # 4. 공고 참여 (POST) - [기능 병합]
    # 주소: /api/posts/1/join/
    path('<int:pk>/join/', TaxiPostJoinView.as_view(), name='taxipost-join'),

    # 5. 공고 이탈 (POST) - [기능 병합]
    # 주소: /api/posts/1/leave/
    path('<int:pk>/leave/', TaxiPostLeaveView.as_view(), name='taxipost-leave'),

    # 6. 입금 요청 (POST) - [기능 병합]
    # 주소: /api/posts/1/request-payment/
    path('<int:pk>/request-payment/', TaxiPostRequestPaymentView.as_view(), name='taxipost-request-payment'),
]