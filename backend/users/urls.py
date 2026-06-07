from django.urls import include, path
from rest_framework_simplejwt.views import TokenRefreshView

from . import views

app_name = "users"

urlpatterns = [
    # Auth
    path("login/", views.LoginView.as_view(), name="login"),
    path("logout/", views.LogoutView.as_view(), name="logout"),
    path("token/refresh/", TokenRefreshView.as_view(), name="token_refresh"),
    # Signup (Frontend flow)
    path(
        "signup/email/", views.SignupEmailSendView.as_view(), name="signup_email_send"
    ),
    path(
        "signup/email/verify/",
        views.SignupEmailVerifyView.as_view(),
        name="signup_email_verify",
    ),
    path("signup/", views.SignupView.as_view(), name="signup"),
    # HEAD aliases (for backward compat if needed)
    path("signup/send-code/", views.SignupEmailSendView.as_view()),
    path("signup/verify-code/", views.SignupEmailVerifyView.as_view()),
    path("signup/final/", views.SignupView.as_view()),
    # User Management
    path("profile/", views.UserProfileView.as_view(), name="user_profile"),
    path("profile/<int:uid>/", views.UserDetailView.as_view(), name="user_detail"),
    path(
        "notification-settings/",
        views.UserNotificationSettingsView.as_view(),
        name="user-notification-settings",
    ),
    # Password Reset
    path("password/request/", views.RequestCodeView.as_view(), name="password_request"),
    path("password/verify/", views.VerifyCodeView.as_view(), name="password_verify"),
    path("password/resend/", views.ResendCodeView.as_view(), name="password_resend"),
    path(
        "password/confirm/",
        views.ConfirmPasswordView.as_view(),
        name="password_confirm",
    ),
    path(
        "password/verify-current/",
        views.VerifyCurrentPasswordView.as_view(),
        name="password_verify_current",
    ),
    path(
        "password/change/",
        views.ChangePasswordView.as_view(),
        name="password_change",
    ),
    path("register/", views.RegisterView.as_view(), name="user_register"),
    path("account/delete/", views.AccountDeleteView.as_view(), name="account_delete"),
    path("withdraw/", views.WithdrawView.as_view(), name="withdraw"),
    path("settings/account/", views.UpdateAccountView.as_view(), name="update_account"),
    path("settings/push/", views.UpdatePushSettingsView.as_view(), name="update_push"),
    # Announcements (Mapped to Posts app)
    # /api/users/announcements/ -> Posts list
    # /api/users/announcements/<id>/ -> Post detail
    path("announcements/", include("posts.urls")),
    # My Announcements
    path(
        "my/announcements/",
        views.MyAnnouncementsView.as_view(),
        name="my_announcements",
    ),
]
