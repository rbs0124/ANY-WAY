from django.urls import path
from . import views

urlpatterns = [
    # 1. '목록' API: "GET /api/notifications/"
    path('', views.NotificationListView.as_view(), name='notification-list'),
    
    # 2. '읽음' API: "PATCH /api/notifications/5/read/" (5번 알림을 읽음)
    path('<int:pk>/read/', views.NotificationMarkAsReadView.as_view(), name='notification-read'),
]