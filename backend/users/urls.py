from django.urls import path

from . import views

"""
users.urls
----------------
users 앱의 API 라우트 모음입니다.

설계 지침:
- 모든 엔드포인트는 JSON 요청/응답을 사용합니다.
- 클라이언트가 이해하기 쉽도록 경로를 명확히 분리(예: password/*)
"""

# 비밀번호 재설정 관련 엔드포인트 (DRF APIView 사용)
urlpatterns = [
    # 인증코드 발송: {"email": "..."}
    path("password/request/", views.RequestCodeView.as_view(), name="password_request"),
    # 인증코드 검증: {"email": "...", "code": "123456"}
    path("password/verify/", views.VerifyCodeView.as_view(), name="password_verify"),
    # 인증코드 재발송(쿨다운 적용): {"email": "..."}
    path("password/resend/", views.ResendCodeView.as_view(), name="password_resend"),
    # 인증 후 비밀번호 변경: {"email": "...", "new_password": "..."}
    path(
        "password/confirm/",
        views.ConfirmPasswordView.as_view(),
        name="password_confirm",
    ),
    # 회원가입(간단): {"email": "...", "password": "..."}
    path("register/", views.RegisterView.as_view(), name="user_register"),
    # 계정 삭제(탈퇴): 인증 필요, body: {"password": "현재비밀번호"}
    path("account/delete/", views.AccountDeleteView.as_view(), name="account_delete"),
]
