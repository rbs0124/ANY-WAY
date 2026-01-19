import random
import re
from typing import Any, Dict, cast

from django.contrib.auth import get_user_model
from django.utils import timezone
from django.utils.crypto import get_random_string
from rest_framework import generics, permissions, serializers, status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.throttling import AnonRateThrottle
from rest_framework.views import APIView
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer
from rest_framework_simplejwt.views import TokenObtainPairView
from rest_framework import generics
from rest_framework.permissions import AllowAny

from .emails import send_password_reset_code_email
from .models import PasswordResetCode, UserNotificationSettings
from .serializers import (
    AccountDeleteSerializer,
    ConfirmPasswordSerializer,
    EmailSerializer,
    UserRegistrationSerializer,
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


# --- 기존(간단) 로그인 및 회원가입 테스트 뷰 -------------------------------
class LoginView(APIView):
    def post(self, request):
        email = request.data.get("email")
        password = request.data.get("password")

        if not email or not password:
            return Response(
                {"error": "이메일과 비밀번호를 모두 입력해주세요."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if not email.endswith(SCHOOL_DOMAIN):
            return Response(
                {"error": f"학교 이메일({SCHOOL_DOMAIN})을 입력해주세요."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        # DB 미연결 개발용 임시 인증
        if email == "admin@gs.anyang.ac.kr" and password == "1234":
            return Response(
                {"message": "로그인 성공(테스트)"}, status=status.HTTP_200_OK
            )
        return Response(
            {"error": "아이디/비밀번호가 올바르지 않습니다.(테스트임)"},
            status=status.HTTP_401_UNAUTHORIZED,
        )


class SignupEmailSendView(APIView):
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
        print("--임시 이메일 발송--")
        print(f"To: {email}")
        print(f"Auth Code: {auth_code}")
        print("----------------------------")

        return Response(
            {"message": "인증코드가 발송되었습니다. (테스트)"},
            status=status.HTTP_200_OK,
        )


class SignupCodeVerifyView(APIView):
    def post(self, request):
        email = request.data.get("email")
        auth_code = request.data.get("auth_code")
        if not email or not auth_code:
            return Response(
                {"error": "이메일과 인증코드를 모두 입력해주세요."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if auth_code == "123456":
            return Response(
                {"message": "인증에 성공했습니다. (테스트)"}, status=status.HTTP_200_OK
            )
        return Response(
            {"error": "인증코드가 올바르지 않거나 만료되었습니다. (테스트)"},
            status=status.HTTP_400_BAD_REQUEST,
        )


class SignupFinalView(APIView):
    def post(self, request):
        email = request.data.get("email")
        password = request.data.get("password")
        if not email or not password:
            return Response(
                {"error": "이메일과 비밀번호를 모두 입력해주세요."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if not (4 <= len(password) <= 12):
            return Response(
                {"error": "비밀번호는 4~12자리로 설정해주세요."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        print("--- [임시] 계정 생성 시도 (DB 연결 없음) ---")
        print(f"Email: {email}")
        print(f"Password: {password}")
        print(f"Nickname: {email.split('@')[0]}")
        print("----------------------------------------")

        return Response(
            {
                "message": "회원가입 성공! (테스트)",
                "email": email,
                "nickname": email.split("@")[0],
            },
            status=status.HTTP_201_CREATED,
        )


# --- 기능브랜치: 비밀번호 재설정 및 계정 관련 고급 뷰 ------------------------
class RequestCodeView(APIView):
    def post(self, request):
        serializer = EmailSerializer(data=request.data)
        if not serializer.is_valid():
            return Response(
                {"detail": f"학교 이메일({SCHOOL_DOMAIN})을 입력해주세요."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        data = cast(Dict[str, Any], serializer.validated_data)
        email = data["email"]

        if not _is_valid_school_email(email):
            return Response(
                {"detail": f"학교 이메일({SCHOOL_DOMAIN})을 입력해주세요."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        try:
            user = User.objects.get(email__iexact=email)
        except User.DoesNotExist:
            return Response(
                {"detail": "인증코드를 발송했습니다."}, status=status.HTTP_200_OK
            )

        code = _generate_code()
        PasswordResetCode.objects.create(user=user, code=code)

        send_password_reset_code_email(
            to_email=email,
            code=code,
            expiry_minutes=CODE_EXPIRY_MINUTES,
            resend=False,
            fail_silently=True,
        )

        return Response(
            {"detail": "인증코드를 발송했습니다."}, status=status.HTTP_200_OK
        )


class VerifyCodeView(APIView):
    def post(self, request):
        serializer = VerifySerializer(data=request.data)
        if not serializer.is_valid():
            return Response(
                {"detail": "인증코드가 올바르지 않거나 만료되었습니다."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        data = cast(Dict[str, Any], serializer.validated_data)
        email = data["email"]
        code = data["code"]

        if not _is_valid_school_email(email):
            return Response(
                {"detail": f"학교 이메일({SCHOOL_DOMAIN})을 입력해주세요."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        try:
            user = User.objects.get(email__iexact=email)
        except User.DoesNotExist:
            return Response(
                {"detail": "인증코드가 올바르지 않거나 만료되었습니다."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        prc = (
            PasswordResetCode.objects.filter(user=user, used=False)
            .order_by("-created_at")
            .first()
        )
        if not prc or prc.is_expired(CODE_EXPIRY_MINUTES):
            return Response(
                {"detail": "인증코드가 올바르지 않거나 만료되었습니다."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if getattr(prc, "attempts", 0) >= MAX_ATTEMPTS:
            prc.used = True
            prc.save()
            return Response(
                {"detail": "인증코드가 올바르지 않거나 만료되었습니다."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if prc.code != str(code):
            prc.attempts = getattr(prc, "attempts", 0) + 1
            if prc.attempts >= MAX_ATTEMPTS:
                prc.used = True
            prc.save()
            return Response(
                {"detail": "인증코드가 올바르지 않거나 만료되었습니다."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        prc.verified = True
        prc.save()
        return Response({"detail": "인증이 완료되었습니다."}, status=status.HTTP_200_OK)


class ResendCodeView(APIView):
    def post(self, request):
        serializer = EmailSerializer(data=request.data)
        if not serializer.is_valid():
            return Response(
                {"detail": f"학교 이메일({SCHOOL_DOMAIN})을 입력해주세요."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        data = cast(Dict[str, Any], serializer.validated_data)
        email = data["email"]

        if not _is_valid_school_email(email):
            return Response(
                {"detail": f"학교 이메일({SCHOOL_DOMAIN})을 입력해주세요."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        try:
            user = User.objects.get(email__iexact=email)
        except User.DoesNotExist:
            return Response(
                {"detail": "인증코드를 재발송했습니다."}, status=status.HTTP_200_OK
            )

        last = (
            PasswordResetCode.objects.filter(user=user).order_by("-created_at").first()
        )
        if (
            last
            and (timezone.now() - last.created_at).total_seconds()
            < RESEND_COOLDOWN_SECONDS
        ):
            return Response(
                {"detail": "잠시 후 다시 시도해주세요."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        code = _generate_code()
        PasswordResetCode.objects.create(user=user, code=code)

        send_password_reset_code_email(
            to_email=email,
            code=code,
            expiry_minutes=CODE_EXPIRY_MINUTES,
            resend=True,
            fail_silently=True,
        )

        return Response(
            {"detail": "인증코드를 재발송했습니다."}, status=status.HTTP_200_OK
        )


class ConfirmPasswordView(APIView):
    def post(self, request):
        print("\n=== [ConfirmPassword Debug] ===")
        print(f"Request Data: {request.data}")

        serializer = ConfirmPasswordSerializer(data=request.data)
        if not serializer.is_valid():
            print(f"Serializer Errors: {serializer.errors}")
            return Response(
                {"detail": "비밀번호 조건을 확인해주세요"},
                status=status.HTTP_400_BAD_REQUEST,
            )

        data = cast(Dict[str, Any], serializer.validated_data)
        email = data["email"]
        new_password = data["new_password"]

        print(f"Target Email: {email}")
        print(f"New Password: {new_password}")

        if not _is_valid_school_email(email):
            return Response(
                {"detail": f"학교 이메일({SCHOOL_DOMAIN})을 입력해주세요."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        try:
            user = User.objects.get(email__iexact=email)
        except User.DoesNotExist:
            print("User not found")
            return Response(
                {"detail": "비밀번호 재설정에 실패했습니다."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        prc = (
            PasswordResetCode.objects.filter(user=user, verified=True, used=False)
            .order_by("-created_at")
            .first()
        )
        if not prc or prc.is_expired(CODE_EXPIRY_MINUTES):
            print("Valid PasswordResetCode not found or expired")
            if prc:
                print(
                    f"Found PRC: {prc}, Expired: {prc.is_expired(CODE_EXPIRY_MINUTES)}"
                )
            else:
                print("No verified/unused PRC found.")

            return Response(
                {"detail": "인증코드가 올바르지 않거나 만료되었습니다."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        user.set_password(new_password)
        user.save()
        print(f"Password updated successfully for {user.email}")

        prc.used = True
        prc.verified = False
        prc.save()

        return Response({"detail": "비밀번호 재설정 완료"}, status=status.HTTP_200_OK)


class RegisterView(APIView):
    def post(self, request):
        serializer = UserRegistrationSerializer(data=request.data)
        if not serializer.is_valid():
            return Response(
                {"detail": "입력값을 확인하세요."}, status=status.HTTP_400_BAD_REQUEST
            )

        user = serializer.save()
        return Response(
            {"detail": "회원가입이 완료되었습니다.", "email": user.email},
            status=status.HTTP_201_CREATED,
        )


class EmailTokenObtainPairSerializer(TokenObtainPairSerializer):
    username_field = "email"

    def validate(self, attrs: dict[str, Any]) -> dict[str, Any]:
        email = attrs.get("email")
        password = attrs.get("password")

        # [DEBUG] 로그인 디버깅
        print("\n=== [Login Debug] ===")
        print(f"Input Email: '{email}'")
        print(f"Input Password: '{password}'")

        if email is None or password is None:
            raise serializers.ValidationError(
                {"detail": "이메일과 비밀번호를 모두 입력해주세요."}
            )

        try:
            user = User.objects.get(email__iexact=email)
            print(f"User Found: {user} (pk={user.pk})")
            print(f"Is Active: {user.is_active}")

            # 비밀번호 확인 로직 분리 (디버깅용)
            is_pw_match = user.check_password(password)
            print(f"Password Match: {is_pw_match}")

        except User.DoesNotExist:
            print("!!! User Not Found !!!")
            raise serializers.ValidationError(
                {"detail": "No active account found with the given credentials"}
            )

        if not is_pw_match or not user.is_active:
            print("!!! Authentication Failed (PW mismatch or Inactive) !!!")
            raise serializers.ValidationError(
                {"detail": "No active account found with the given credentials"}
            )

        token = self.get_token(user)
        data = {"refresh": str(token), "access": str(getattr(token, "access_token"))}
        return data


class EmailTokenObtainPairView(TokenObtainPairView):
    serializer_class = EmailTokenObtainPairSerializer
    throttle_classes = [LoginRateThrottle, AnonRateThrottle]


class AccountDeleteView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        serializer = AccountDeleteSerializer(data=request.data)
        if not serializer.is_valid():
            return Response(
                {"detail": "비밀번호를 입력해주세요."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        data = cast(Dict[str, Any], serializer.validated_data)
        password = data["password"]
        user = request.user

        if not user.check_password(password):
            return Response(
                {"detail": "비밀번호가 올바르지 않습니다."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        try:
            user.is_active = False
            user.set_unusable_password()
            unique_suffix = f"{user.pk}_{int(timezone.now().timestamp())}"
            user.email = f"deleted+{unique_suffix}@deleted.local"
            user.nickname = f"deleted_{unique_suffix}"[:50]  # nickname unique 제약 해결
            try:
                user.username = user.email
            except Exception:
                pass
            user.save()
        except Exception as exc:
            return Response(
                {"detail": f"계정 삭제 중 오류가 발생했습니다: {exc}"},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR,
            )

        return Response({"detail": "탈퇴가 완료되었습니다."}, status=status.HTTP_200_OK)


# --- 사용자 설정 관련 뷰 ---------------------------------------------------
class LogoutView(APIView):
    """로그아웃 API"""

    def post(self, request):
        return Response({"message": "로그아웃 되었습니다."}, status=status.HTTP_200_OK)


class WithdrawView(APIView):
    """회원 탈퇴 API"""

    permission_classes = [IsAuthenticated]

    def delete(self, request):
        password = request.data.get("password")

        if not password:
            return Response(
                {"error": "비밀번호를 입력해주세요."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        user = request.user

        if not user.check_password(password):
            return Response(
                {"error": "비밀번호가 올바르지 않습니다."},
                status=status.HTTP_401_UNAUTHORIZED,
            )

        try:
            user.is_active = False
            user.set_unusable_password()
            unique_suffix = f"{user.pk}_{int(timezone.now().timestamp())}"
            user.email = f"deleted+{unique_suffix}@deleted.local"
            user.nickname = f"deleted_{unique_suffix}"[:50]  # nickname unique 제약 해결
            try:
                user.username = user.email
            except Exception:
                pass
            user.save()
            return Response(
                {"message": "회원 탈퇴가 완료되었습니다."}, status=status.HTTP_200_OK
            )
        except Exception as exc:
            return Response(
                {"error": f"계정 삭제 중 오류가 발생했습니다: {exc}"},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR,
            )


class UpdateAccountView(APIView):
    """계좌 정보 변경 API"""

    permission_classes = [IsAuthenticated]

    def patch(self, request):
        new_account = request.data.get("account_number")
        if not new_account:
            return Response(
                {"error": "새 계좌번호를 입력해주세요."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        user = request.user
        user.account_number = new_account
        user.save()
        return Response(
            {
                "message": "계좌번호가 변경되었습니다.",
                "account_number": user.account_number,
            },
            status=status.HTTP_200_OK,
        )


class UpdatePushSettingsView(APIView):
    """푸시 알림 설정 변경 API"""

    permission_classes = [IsAuthenticated]

    def patch(self, request):
        is_enabled = request.data.get("is_push_enabled")
        if is_enabled is None:
            return Response(
                {"error": "설정값(true/false)을 입력해주세요."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        user = request.user
        user.is_push_enabled = is_enabled
        user.save()
        return Response(
            {"message": "알림 설정 변경 완료", "is_push_enabled": user.is_push_enabled},
            status=status.HTTP_200_OK,
        )


class UserNotificationSettingsView(generics.RetrieveUpdateAPIView):
    """알림 설정을 조회하고 수정하는 API"""

    serializer_class = UserNotificationSettingsSerializer
    permission_classes = [AllowAny]  # 임시로 AllowAny 설정

    def get_object(self):
        # 임시: 1번 유저를 강제로 가져오기 (테스트용)
        try:
            test_user = get_user_model().objects.get(id=1)
        except get_user_model().DoesNotExist:
            raise Exception(
                "Test user (id=1) not found! 'admin' 페이지에서 'admin' 계정(id=1)을 만들어주세요!"
            )

        settings, created = UserNotificationSettings.objects.get_or_create(
            user=test_user
        )
        return settings
