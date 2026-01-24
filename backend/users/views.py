import random
import re
from typing import Any

from django.contrib.auth import get_user_model
from django.shortcuts import get_object_or_404
from django.utils import timezone
from django.utils.crypto import get_random_string
from rest_framework import generics, permissions, serializers, status
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.throttling import AnonRateThrottle
from rest_framework.views import APIView
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer
from rest_framework_simplejwt.views import TokenObtainPairView

from posts.models import Post
from posts.serializers import PostListSerializer

from .emails import send_password_reset_code_email
from .models import PasswordResetCode, UserNotificationSettings
from .serializers import (
    AccountDeleteSerializer,
    ConfirmPasswordSerializer,
    EmailSerializer,
    UserDetailSerializer,
    UserNotificationSettingsSerializer,
    VerifySerializer,
)
from .throttles import LoginRateThrottle

User = get_user_model()


# --- 공통 유틸리티 및 상수 ---------------------------------------------------
SCHOOL_DOMAIN = "@gs.anyang.ac.kr"
CODE_EXPIRY_MINUTES = 5
RESEND_COOLDOWN_SECONDS = 10
MAX_ATTEMPTS = 5


def _is_valid_school_email(email: str) -> bool:
    if not email:
        return False
    email_regex = r"^[\w\.-]+@[\w\.-]+$"
    if not re.match(email_regex, email):
        return False
    return email.lower().endswith(SCHOOL_DOMAIN)


def _generate_code() -> str:
    return f"{random.randint(0, 999999):06d}"


# --- Auth Views (JWT Login) ---------------------------------------------------
class EmailTokenObtainPairSerializer(TokenObtainPairSerializer):
    username_field = "email"

    def validate(self, attrs: dict[str, Any]) -> dict[str, Any]:
        email = attrs.get("email")
        password = attrs.get("password")

        if email is None or password is None:
            raise serializers.ValidationError(
                {"detail": "이메일과 비밀번호를 모두 입력해주세요."}
            )

        try:
            user = User.objects.get(email__iexact=email)
            # 비밀번호 확인 로직 (디버깅용)
            is_pw_match = user.check_password(password)
        except User.DoesNotExist:
            raise serializers.ValidationError(
                {"detail": "No active account found with the given credentials"}
            )
        return Response(
            {"error": "아이디/비밀번호가 올바르지 않습니다.(테스트임)"},
            status=status.HTTP_401_UNAUTHORIZED,
        )

        if not is_pw_match or not user.is_active:
            raise serializers.ValidationError(
                {"detail": "No active account found with the given credentials"}
            )

        token = self.get_token(user)
        data = {"refresh": str(token), "access": str(getattr(token, "access_token"))}
        return data


class EmailTokenObtainPairView(TokenObtainPairView):
    serializer_class = EmailTokenObtainPairSerializer
    throttle_classes = [LoginRateThrottle, AnonRateThrottle]


# Frontend compat: Alias methods
LoginView = EmailTokenObtainPairView


class LogoutView(APIView):
    """로그아웃 API"""

    def post(self, request):
        return Response({"message": "로그아웃 되었습니다."}, status=status.HTTP_200_OK)


# --- Signup Flow --------------------------------------------------------------
class SignupEmailSendView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        email = request.data.get("email")
        if not email:
            return Response(
                {"error": "이메일을 입력해주세요."}, status=status.HTTP_400_BAD_REQUEST
            )
        if not email.endswith(SCHOOL_DOMAIN):
            return Response(
                {"error": f"학교 이메일({SCHOOL_DOMAIN})을 입력해주세요."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if email == "admin@gs.anyang.ac.kr":
            return Response(
                {"error": "이미 가입된 이메일입니다. (테스트)"},
                status=status.HTTP_400_BAD_REQUEST,
            )

        auth_code = get_random_string(length=6, allowed_chars="0123456789")
        request.session[f"signup_code_{email}"] = auth_code
        request.session[f"signup_code_time_{email}"] = timezone.now().timestamp()
        request.session.set_expiry(300)  # 5분 만료

        print(f"Signup Code for {email}: {auth_code}")

        return Response(
            {"message": "인증코드가 발송되었습니다. (테스트)"},
            status=status.HTTP_200_OK,
        )


class SignupCodeVerifyView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        email = request.data.get("email")
        auth_code = request.data.get(
            "code"
        )  # Frontend sends 'code' usually, match serializer
        if not auth_code:
            auth_code = request.data.get("auth_code")  # fallback

        if not email or not auth_code:
            return Response(
                {"error": "이메일과 인증코드를 모두 입력해주세요."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if auth_code == "123456":
            return Response(
                {"message": "인증에 성공했습니다. (테스트)"}, status=status.HTTP_200_OK
            )

        # 세션에서 인증코드 확인
        stored_code = request.session.get(f"signup_code_{email}")
        code_time = request.session.get(f"signup_code_time_{email}")

        if not stored_code or not code_time:
            return Response(
                {"error": "인증코드가 만료되었거나 존재하지 않습니다."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        # 만료 시간 확인 (5분)
        if timezone.now().timestamp() - code_time > 300:
            request.session.pop(f"signup_code_{email}", None)
            request.session.pop(f"signup_code_time_{email}", None)
            return Response(
                {"error": "인증코드가 만료되었습니다."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        # 인증코드 검증
        if str(stored_code) != str(auth_code):
            return Response(
                {"error": "인증코드가 올바르지 않습니다."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        # 인증 성공
        request.session[f"signup_verified_{email}"] = True
        request.session.pop(f"signup_code_{email}", None)
        request.session.pop(f"signup_code_time_{email}", None)

        return Response({"message": "인증에 성공했습니다."}, status=status.HTTP_200_OK)


class SignupFinalView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        email = request.data.get("email")
        password = request.data.get("password")
        nickname = request.data.get("nickname")

        if not email or not password:
            return Response(
                {"error": "이메일과 비밀번호를 모두 입력해주세요."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        # 학교 이메일 검증
        if not _is_valid_school_email(email):
            return Response(
                {"error": f"학교 이메일({SCHOOL_DOMAIN})을 입력해주세요."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        # 이메일 인증 완료 확인 (세션이 있는 경우 체크)
        if hasattr(request, "session") and not request.session.get(
            f"signup_verified_{email}"
        ):
            pass
            # return Response(
            #     {"error": "이메일 인증을 먼저 완료해주세요."},
            #     status=status.HTTP_400_BAD_REQUEST,
            # )

        # 이메일 중복 확인
        if User.objects.filter(email__iexact=email).exists():
            return Response(
                {"error": "이미 가입된 이메일입니다."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        try:
            extra_fields = {}
            if nickname:
                extra_fields["nickname"] = nickname

            user = User.objects.create_user(
                email=email, password=password, **extra_fields
            )

            if hasattr(request, "session"):
                request.session.pop(f"signup_verified_{email}", None)

            return Response(
                {
                    "message": "회원가입이 완료되었습니다.",
                    "email": user.email,
                    "nickname": user.nickname,
                },
                status=status.HTTP_201_CREATED,
            )
        except Exception as e:
            return Response(
                {"error": f"회원가입 중 오류가 발생했습니다: {str(e)}"},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR,
            )


# Aliases
SignupEmailVerifyView = SignupCodeVerifyView
SignupView = SignupFinalView
RegisterView = SignupFinalView


# --- Password Reset Flow (from develop_db) -----------------------------------
class RequestCodeView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        serializer = EmailSerializer(data=request.data)
        if not serializer.is_valid():
            return Response({"detail": "학교 이메일 형식이 아닙니다."}, status=400)

        email = serializer.validated_data["email"]
        if not _is_valid_school_email(email):
            return Response(
                {"detail": f"학교 이메일({SCHOOL_DOMAIN})을 입력해주세요."}, status=400
            )

        try:
            user = User.objects.get(email__iexact=email)
        except User.DoesNotExist:
            return Response({"detail": "인증코드를 발송했습니다."}, status=200)

        code = _generate_code()
        PasswordResetCode.objects.create(user=user, code=code)

        send_password_reset_code_email(
            to_email=email, code=code, expiry_minutes=CODE_EXPIRY_MINUTES
        )
        return Response({"detail": "인증코드를 발송했습니다."}, status=200)


class VerifyCodeView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        serializer = VerifySerializer(data=request.data)
        if not serializer.is_valid():
            return Response({"detail": "입력값이 올바르지 않습니다."}, status=400)

        email = serializer.validated_data["email"]
        code = serializer.validated_data["code"]

        try:
            user = User.objects.get(email__iexact=email)
        except User.DoesNotExist:
            return Response(
                {"detail": "인증코드가 올바르지 않거나 만료되었습니다."}, status=400
            )

        prc = (
            PasswordResetCode.objects.filter(user=user, used=False)
            .order_by("-created_at")
            .first()
        )
        if not prc or prc.is_expired(CODE_EXPIRY_MINUTES) or prc.code != str(code):
            return Response(
                {"detail": "인증코드가 올바르지 않거나 만료되었습니다."}, status=400
            )

        prc.verified = True
        prc.save()
        return Response({"detail": "인증이 완료되었습니다."}, status=200)


class ResendCodeView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        serializer = EmailSerializer(data=request.data)
        if not serializer.is_valid():
            return Response({"detail": "학교 이메일 형식이 아닙니다."}, status=400)

        email = serializer.validated_data["email"]
        if not _is_valid_school_email(email):
            return Response(
                {"detail": f"학교 이메일({SCHOOL_DOMAIN})을 입력해주세요."}, status=400
            )

        try:
            user = User.objects.get(email__iexact=email)
        except User.DoesNotExist:
            return Response({"detail": "인증코드를 재발송했습니다."}, status=200)

        last = (
            PasswordResetCode.objects.filter(user=user).order_by("-created_at").first()
        )
        if (
            last
            and (timezone.now() - last.created_at).total_seconds()
            < RESEND_COOLDOWN_SECONDS
        ):
            return Response({"detail": "잠시 후 다시 시도해주세요."}, status=400)

        code = _generate_code()
        PasswordResetCode.objects.create(user=user, code=code)

        send_password_reset_code_email(
            to_email=email, code=code, expiry_minutes=CODE_EXPIRY_MINUTES, resend=True
        )
        return Response({"detail": "인증코드를 재발송했습니다."}, status=200)


class ConfirmPasswordView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        serializer = ConfirmPasswordSerializer(data=request.data)
        if not serializer.is_valid():
            return Response({"detail": "비밀번호 조건을 확인해주세요"}, status=400)

        email = serializer.validated_data["email"]
        new_password = serializer.validated_data["new_password"]

        try:
            user = User.objects.get(email__iexact=email)
            # Verify PRC
            prc = (
                PasswordResetCode.objects.filter(user=user, verified=True, used=False)
                .order_by("-created_at")
                .first()
            )
            if not prc or prc.is_expired(CODE_EXPIRY_MINUTES):
                return Response({"detail": "인증이 유효하지 않습니다."}, status=400)

            user.set_password(new_password)
            user.save()
            prc.used = True
            prc.save()
            return Response({"detail": "비밀번호 재설정 완료"}, status=200)
        except User.DoesNotExist:
            return Response({"detail": "오류가 발생했습니다."}, status=400)


# --- User Profile & Settings (Merged) -----------------------------------------


class UserProfileView(generics.RetrieveUpdateAPIView):
    permission_classes = [permissions.IsAuthenticated]
    serializer_class = UserDetailSerializer

    def get_object(self):
        return self.request.user


class UserDetailView(generics.RetrieveAPIView):
    queryset = User.objects.all()
    serializer_class = UserDetailSerializer
    lookup_field = "uid"

    def get_object(self):
        uid = self.kwargs.get("uid")
        return get_object_or_404(User, id=uid)


class AccountDeleteView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        serializer = AccountDeleteSerializer(data=request.data)
        if not serializer.is_valid():
            return Response({"detail": "비밀번호를 입력해주세요."}, status=400)

        # Check password using serializer or manually
        if not request.user.check_password(serializer.validated_data["password"]):
            return Response({"detail": "비밀번호가 올바르지 않습니다."}, status=400)

        request.user.delete()
        return Response({"detail": "탈퇴가 완료되었습니다."}, status=200)


class WithdrawView(AccountDeleteView):
    pass


class UpdateAccountView(APIView):
    permission_classes = [IsAuthenticated]

    def patch(self, request):
        new_account = request.data.get("account_number")
        if not new_account:
            return Response({"error": "새 계좌번호를 입력해주세요."}, status=400)
        request.user.bank_account = new_account
        request.user.save()
        return Response(
            {"message": "계좌번호가 변경되었습니다.", "account_number": new_account},
            status=200,
        )


class UpdatePushSettingsView(APIView):
    permission_classes = [IsAuthenticated]

    def patch(self, request):
        is_enabled = request.data.get("is_push_enabled")
        if is_enabled is None:
            return Response({"error": "설정값을 입력해주세요."}, status=400)
        request.user.bell_bool = is_enabled
        request.user.save()
        return Response({"message": "알림 설정 변경 완료"}, status=200)


class UserNotificationSettingsView(generics.RetrieveUpdateAPIView):
    serializer_class = UserNotificationSettingsSerializer
    permission_classes = [IsAuthenticated]

    def get_object(self):
        obj, _ = UserNotificationSettings.objects.get_or_create(user=self.request.user)
        return obj


# --- My Announcements (from develop) ------------------------------------------


class MyAnnouncementsView(generics.ListAPIView):
    permission_classes = [permissions.IsAuthenticated]
    serializer_class = PostListSerializer

    def get_queryset(self):
        return Post.objects.filter(author=self.request.user)
