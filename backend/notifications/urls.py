from django.urls import path

from . import views

urlpatterns = [
    path("", views.NotificationListView.as_view(), name="notification-list"),
    path(
        "unread-count/",
        views.NotificationUnreadCountView.as_view(),
        name="notification-unread-count",
    ),
    path(
        "device-tokens/",
        views.DeviceTokenRegisterView.as_view(),
        name="notification-device-token-register",
    ),
    path(
        "device-tokens/deactivate/",
        views.DeviceTokenDeactivateView.as_view(),
        name="notification-device-token-deactivate",
    ),
    path(
        "<int:pk>/read/",
        views.NotificationMarkAsReadView.as_view(),
        name="notification-read",
    ),
]
