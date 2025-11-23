from django.urls import path
#users/views.py에 만든 LoginView, SignupEmailSendView를 가져옴
from .views import (
    LoginView, SignupEmailSendView, SignupCodeVerifyView, SignupFinalView,
    LogoutView, WithdrawView, 
    PasswordResetSendCodeView, PasswordResetVerifyCodeView, PasswordResetConfirmView,
    UpdateAccountView, UpdatePushSettingsView
)

urlpatterns = [
    #앱이 "http://.../users/login"주소로 POST요청을 보내면,
    #LoginView가 처리하도록 연결
    # 로그인 창구
    path('login/', LoginView.as_view()), # (경로 끝에 /를 붙이는 것이 Django 표준)

    # 회원가입 1단계 창구
    path('signup/send-code/', SignupEmailSendView.as_view()),

    # 회원가입 2단계 창구
    path('signup/verify-code/', SignupCodeVerifyView.as_view()),

    path('signup/final/', SignupFinalView.as_view()),

    #(환경설정) 회원 탈퇴
    path('withdraw/', WithdrawView.as_view()),

    #(환경설정) 비밀번호 재설정
    path('password/reset/send-code/', PasswordResetSendCodeView.as_view()),
    path('password/reset/verify-code/', PasswordResetVerifyCodeView.as_view()),
    path('password/reset/confirm/', PasswordResetConfirmView.as_view()),

    path('logout/', LogoutView.as_view()),
    path('withdraw/', WithdrawView.as_view()),
    path('settings/account/', UpdateAccountView.as_view()),
    path('settings/push/', UpdatePushSettingsView.as_view()),
]