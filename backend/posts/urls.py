from django.urls import path
from .views import (
    PostListView,               # 목록 조회
    PostCreateView,             # 등록
    PostDetailUpdateDeleteView, # 상세/수정/삭제
    PostJoinView,               # 참여
    PostLeaveView,              # 이탈
    PostRequestPaymentView,     # 입금 요청
    # SettlementListView              # 내 정산 내역 조회
)

urlpatterns = [
    # 1. 공고 목록 조회 (GET)
    path('', PostListView.as_view(), name='taxipost-list'),
    
    # 2. 공고 등록 (POST)
    path('create/', PostCreateView.as_view(), name='taxipost-create'),
    
    # 3. 공고 상세/수정/삭제 (GET, PATCH, DELETE)
    path('<int:pk>/', PostDetailUpdateDeleteView.as_view(), name='taxipost-detail-update-delete'),

    # 4. 공고 참여 (POST)
    path('<int:pk>/join/', PostJoinView.as_view(), name='taxipost-join'),

    # 5. 공고 이탈 (POST)
    path('<int:pk>/leave/', PostLeaveView.as_view(), name='taxipost-leave'),

    # 6. 입금 요청 (POST)
    path('<int:pk>/request-payment/', PostRequestPaymentView.as_view(), name='taxipost-request-payment'),

    # 7. 내 정산 내역 조회 (GET) - [새로 추가된 병합 기능]
    # path('my-settlements/', SettlementListView.as_view(), name='settlement-list'),
]