from django.urls import path
from . import views

urlpatterns = [
    # 1. '목록' (GET) API: " /api/posts/ "
    path('', views.PostListView.as_view(), name='post-list'),
    
    # 2. '등록' (POST) API: " /api/posts/create/ "
    path('create/', views.PostCreateView.as_view(), name='post-create'),

    # 3. '참여' (POST) API: " /api/posts/5/join/ " (5번 공고에 참여)
    path('<int:pk>/join/', views.PostJoinView.as_view(), name='post-join'),

    # 4. '이탈' (POST) API: " /api/posts/5/leave/ " (5번 공고에서 이탈)
    path('<int:pk>/leave/', views.PostLeaveView.as_view(), name='post-leave'),

    # 5. '입금 요청' (POST) API: " /api/posts/5/request-payment/ "
    path('<int:pk>/request-payment/', views.PostRequestPaymentView.as_view(), name='post-request-payment'),
]