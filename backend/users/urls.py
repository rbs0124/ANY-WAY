from django.urls import path

from . import views

"""
users.urls
----------------
통합된 users 앱의 API 라우트입니다.
"""

urlpatterns = [
    # 기존(간단) 로그인/회원가입 테스트 엔드포인트
    path("login/", views.LoginView.as_view(), name="login"),
    path(
        "signup/send-code/",
        views.SignupEmailSendView.as_view(),
        name="signup_send_code",
    ),
    path(
        "signup/verify-code/",
        views.SignupCodeVerifyView.as_view(),
        name="signup_verify_code",
    ),
    path("signup/final/", views.SignupFinalView.as_view(), name="signup_final"),
    # 비밀번호 재설정 관련 엔드포인트
    path("password/request/", views.RequestCodeView.as_view(), name="password_request"),
    path("password/verify/", views.VerifyCodeView.as_view(), name="password_verify"),
    path("password/resend/", views.ResendCodeView.as_view(), name="password_resend"),
    path(
        "password/confirm/",
        views.ConfirmPasswordView.as_view(),
        name="password_confirm",
    ),
    # 회원가입/계정 관리
    path("register/", views.RegisterView.as_view(), name="user_register"),
    path("account/delete/", views.AccountDeleteView.as_view(), name="account_delete"),
    # 로그아웃 및 사용자 설정
    path("logout/", views.LogoutView.as_view(), name="logout"),
    path("withdraw/", views.WithdrawView.as_view(), name="withdraw"),
    path("settings/account/", views.UpdateAccountView.as_view(), name="update_account"),
    path("settings/push/", views.UpdatePushSettingsView.as_view(), name="update_push"),
    # Feature branch additions
    path(
        "notification-settings/",
        views.UserNotificationSettingsView.as_view(),
        name="user-notification-settings",
    ),
]
