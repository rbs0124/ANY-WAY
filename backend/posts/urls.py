from django.urls import path

from settlements.views import SettlementListView

from . import views

urlpatterns = [
    # 1. '목록' (GET) API: " /api/posts/ "
    path("", views.PostListView.as_view(), name="post-list"),
    # 2. '등록' (POST) API: " /api/posts/create/ "
    path("create/", views.PostCreateView.as_view(), name="post-create"),
    # 3. '상세/수정/삭제' (GET/PATCH/DELETE) API
    path("<int:pk>/", views.PostDetailUpdateDeleteView.as_view(), name="post-detail"),
    # 4. '참여' (POST) API: " /api/posts/5/join/ " (5번 공고에 참여)
    path("<int:pk>/join/", views.PostJoinView.as_view(), name="post-join"),
    # 5. '이탈' (POST) API: " /api/posts/5/leave/ " (5번 공고에서 이탈)
    path("<int:pk>/leave/", views.PostLeaveView.as_view(), name="post-leave"),
    # 6. '입금 요청' (POST) API: " /api/posts/5/request-payment/ "
    path(
        "<int:pk>/request-payment/",
        views.PostRequestPaymentView.as_view(),
        name="post-request-payment",
    ),
    # 7. '정산 내역 목록' (GET) API: " /api/posts/post-settlements/ "
    path(
        "post-settlements/",
        SettlementListView.as_view(),
        name="post-settlement-list",
    ),
]
