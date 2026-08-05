import random
import re
import logging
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
from posts.serializers import PostSerializer

from .email_config import EmailNotConfiguredError, ensure_email_send_ready
from .emails import send_password_reset_code_email, send_signup_verification_email
from .http_email import HttpEmailDeliveryError, uses_http_email
from .models import PasswordResetCode, UserNotificationSettings, EmailVerification
from .serializers import (
    AccountDeleteSerializer,
    ChangePasswordSerializer,
    ConfirmPasswordSerializer,
    VerifyCurrentPasswordSerializer,
    EmailSerializer,
    UserDetailSerializer,
    UserNotificationSettingsSerializer,
    VerifySerializer,
)
from .throttles import LoginRateThrottle

logger = logging.getLogger(__name__)
User = get_user_model()


# --- 공통 유틸리티 및 상수 ---------------------------------------------------
SCHOOL_DOMAIN = "@gs.anyang.ac.kr"
CODE_EXPIRY_MINUTES = 10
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
    """이메일 + 비밀번호로 JWT(access/refresh) 발급. 커스텀 User의 USERNAME_FIELD가 email."""

    username_field = "email"

    def validate(self, attrs):
        # 이메일을 소문자로 변환하여 일관성 유지
        attrs['email'] = attrs.get('email', '').strip().lower()
        return super().validate(attrs)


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
        email = str(request.data.get("email", "")).strip().lower()
        if not email:
            return Response(
                {"error": "이메일을 입력해 주세요."}, status=status.HTTP_400_BAD_REQUEST
            )
        if not email.endswith(SCHOOL_DOMAIN):
            return Response(
                {"error": f"학교 이메일({SCHOOL_DOMAIN})을 입력해 주세요."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if User.objects.filter(email=email).exists():
            return Response(
                {"error": "이미 가입된 이메일입니다."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        # 짧은 시간 내 중복 발송 요청을 서버에서 방어합니다.
        latest_verification = (
            EmailVerification.objects.filter(email=email).order_by("-created_at").first()
        )
        if (
            latest_verification
            and (timezone.now() - latest_verification.created_at).total_seconds()
            < RESEND_COOLDOWN_SECONDS
        ):
            return Response(
                {
                    "error": f"인증코드는 {RESEND_COOLDOWN_SECONDS}초 후 다시 요청할 수 있습니다."
                },
                status=status.HTTP_429_TOO_MANY_REQUESTS,
            )

        auth_code = get_random_string(length=6, allowed_chars="0123456789")
        try:
            sent_count = send_signup_verification_email(
                to_email=email,
                code=auth_code,
                expiry_minutes=CODE_EXPIRY_MINUTES,
                fail_silently=False,
            )
            if sent_count < 1:
                logger.error("Signup verification email send returned 0 for %s", email)
                return Response(
                    {
                        "error": "인증코드 발송에 실패했습니다. 잠시 후 다시 시도해 주세요."
                    },
                    status=status.HTTP_500_INTERNAL_SERVER_ERROR,
                )
        except EmailNotConfiguredError as exc:
            logger.error("Signup email configuration error: %s", exc)
            return Response(
                {
                    "error": "메일 서버 설정이 완료되지 않았습니다. 관리자에게 문의해 주세요."
                },
                status=status.HTTP_500_INTERNAL_SERVER_ERROR,
            )
        except HttpEmailDeliveryError as exc:
            logger.error("Signup HTTP email delivery error: %s", exc)
            return Response(
                {"error": "인증코드 발송에 실패했습니다. 잠시 후 다시 시도해 주세요."},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR,
            )
        except Exception as exc:
            logger.exception(
                "Signup verification email send failed for %s: %s", email, exc
            )
            return Response(
                {"error": "인증코드 발송에 실패했습니다. 잠시 후 다시 시도해 주세요."},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR,
            )

        EmailVerification.objects.filter(email=email).delete()
        EmailVerification.objects.create(
            email=email,
            code=auth_code,
            is_verified=False,
        )

        logger.info("Signup verification email sent to %s", email)
        return Response(
            {"message": "인증코드가 발송되었습니다."},
            status=status.HTTP_200_OK,
        )


class SignupCodeVerifyView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        email = str(request.data.get("email", "")).strip().lower()
        auth_code = request.data.get(
            "code"
        )  # Frontend sends 'code' usually, match serializer
        if not auth_code:
            auth_code = request.data.get("auth_code")  # fallback

        if not email or not auth_code:
            return Response(
                {"error": "이메일과 인증코드를 모두 입력해 주세요."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        auth_code = str(auth_code).strip()

        verification = EmailVerification.objects.filter(email=email).order_by("-created_at").first()

        if not verification or verification.code != str(auth_code):
            return Response({"error": "인증코드가 올바르지 않습니다."}, status=400)

        if verification.is_expired(CODE_EXPIRY_MINUTES):
            return Response({"error": "인증코드가 만료되었습니다."}, status=400)

        # 인증 성공 처리
        verification.is_verified = True
        verification.save()

        return Response({"message": "인증에 성공했습니다."}, status=200)


class SignupFinalView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        email = str(request.data.get("email", "")).strip().lower()
        password = request.data.get("password")
        nickname = request.data.get("nickname")

        if not email or not password:
            return Response(
                {"error": "이메일과 비밀번호를 모두 입력해 주세요."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        password = str(password)
        if len(password) < 8 or len(password) > 12:
            return Response(
                {"error": "비밀번호는 8~12자여야 합니다."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        # 학교 이메일 검증
        if not _is_valid_school_email(email):
            return Response(
                {"error": f"학교 이메일({SCHOOL_DOMAIN})을 입력해 주세요."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        verify_check = EmailVerification.objects.filter(email=email, is_verified=True).exists()
        if not verify_check:
            return Response({"error": "이메일 인증이 완료되지 않았습니다."}, status=400)

        # 이메일 중복 확인
        if User.objects.filter(email__iexact=email).exists():
            return Response(
                {"error": "이미 가입된 이메일입니다."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        try:
            extra_fields = {"auth": True}
            if nickname:
                extra_fields["nickname"] = nickname

            user = User.objects.create_user(
                email=email, password=password, **extra_fields
            )

            bank_name = str(request.data.get("bank_name", "")).strip()
            account_number = str(
                request.data.get("account_number")
                or request.data.get("bank_account")
                or ""
            ).strip()
            if account_number:
                if len(account_number) < 10:
                    user.delete()
                    return Response(
                        {"error": "계좌번호를 다시 확인해 주세요."},
                        status=status.HTTP_400_BAD_REQUEST,
                    )
                user.bank_account = (
                    f"{bank_name} {account_number}" if bank_name else account_number
                )
                user.save(update_fields=["bank_account"])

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

        email = serializer.validated_data["email"].strip().lower()
        if not _is_valid_school_email(email):
            return Response(
                {"detail": f"학교 이메일({SCHOOL_DOMAIN})을 입력해 주세요."}, status=400
            )

        try:
            user = User.objects.get(email=email)
        except User.DoesNotExist:
            return Response({"detail": "가입되지 않은 이메일입니다."}, status=404)

        code = _generate_code()
        PasswordResetCode.objects.update_or_create(
            user=user,
            defaults={'code': code, 'created_at': timezone.now(), 'verified': False, 'used': False}
        )

        try:
            sent_count = send_password_reset_code_email(
                to_email=email,
                code=code,
                expiry_minutes=CODE_EXPIRY_MINUTES,
                fail_silently=False,
            )
            if sent_count < 1:
                logger.error("Password reset email send returned 0 for %s", email)
                return Response(
                    {
                        "detail": "이메일 발송 중 오류가 발생했습니다. 잠시 후 다시 시도해 주세요."
                    },
                    status=500,
                )
            print(f"✅ [{email}] 비밀번호 재설정 메일 발송 성공: {code}")
            return Response({"detail": "인증코드를 발송했습니다."}, status=200)
        except EmailNotConfiguredError as exc:
            logger.error("Password reset email configuration error: %s", exc)
            return Response(
                {
                    "detail": "메일 서버 설정이 완료되지 않았습니다. 관리자에게 문의해 주세요."
                },
                status=500,
            )
        except Exception as exc:
            logger.exception("Password reset email send failed for %s: %s", email, exc)
            return Response(
                {"detail": "이메일 발송 중 오류가 발생했습니다. 잠시 후 다시 시도해 주세요."},
                status=500,
            )


class VerifyCodeView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        serializer = VerifySerializer(data=request.data)
        if not serializer.is_valid():
            return Response({"detail": "입력값이 올바르지 않습니다."}, status=400)

        email = serializer.validated_data["email"].strip().lower()
        code = serializer.validated_data["code"].strip()

        try:
            user = User.objects.get(email__iexact=email)
            # 가장 최근의 사용하지 않은 코드를 가져옴
            prc = PasswordResetCode.objects.filter(user=user, used=False).order_by("-created_at").first()

            if not prc:
                print(f"❌ [{email}] 발급된 코드가 존재하지 않음")
                return Response({"detail": "인증코드가 올바르지 않거나 만료되었습니다."}, status=400)

            # 디버깅 로그 (운영 시 삭제)
            print(f"📡 DB코드: '{prc.code}' | 입력코드: '{code}'")

            if prc.is_expired(CODE_EXPIRY_MINUTES):
                print(f"❌ [{email}] 코드 만료됨")
                return Response({"detail": "만료된 코드입니다."}, status=400)

            if prc.code != code:
                print(f"❌ [{email}] 코드 불일치")
                return Response({"detail": "인증코드가 올바르지 않습니다."}, status=400)

            # 모든 검증 통과
            prc.verified = True
            prc.save()
            return Response({"detail": "인증이 완료되었습니다."}, status=200)

        except User.DoesNotExist:
            return Response({"detail": "사용자를 찾을 수 없습니다."}, status=400)


class ResendCodeView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        serializer = EmailSerializer(data=request.data)
        if not serializer.is_valid():
            return Response({"detail": "학교 이메일 형식이 아닙니다."}, status=400)

        email = serializer.validated_data["email"].strip().lower()
        if not _is_valid_school_email(email):
            return Response(
                {"detail": f"학교 이메일({SCHOOL_DOMAIN})을 입력해 주세요."}, status=400
            )

        try:
            user = User.objects.get(email__iexact=email)
        except User.DoesNotExist:
            return Response({"detail": "인증코드를 재발송했습니다."}, status=200)

        last = PasswordResetCode.objects.filter(user=user).order_by("-created_at").first()
        if last and (timezone.now() - last.created_at).total_seconds() < RESEND_COOLDOWN_SECONDS:
            return Response({"detail": "잠시 후 다시 시도해 주세요."}, status=400)

        code = _generate_code()
        
        PasswordResetCode.objects.update_or_create(
            user=user,
            defaults={'code': code, 'created_at': timezone.now(), 'verified': False, 'used': False}
        )

        send_password_reset_code_email(to_email=email, code=code, expiry_minutes=CODE_EXPIRY_MINUTES, resend=True)
        print(f"🔄 [{email}] 코드 재발송 성공: {code}")
        return Response({"detail": "인증코드를 재발송했습니다."}, status=200)


class VerifyCurrentPasswordView(APIView):
    """로그인 상태에서 현재 비밀번호 일치 여부를 확인."""

    permission_classes = [IsAuthenticated]

    def post(self, request):
        serializer = VerifyCurrentPasswordSerializer(data=request.data)
        if not serializer.is_valid():
            return Response(
                {"detail": "현재 비밀번호를 입력해 주세요."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        current_password = serializer.validated_data["current_password"]
        if not request.user.check_password(current_password):
            return Response(
                {"detail": "현재 비밀번호가 일치하지 않습니다."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        return Response(
            {"detail": "현재 비밀번호가 확인되었습니다."},
            status=status.HTTP_200_OK,
        )


class ChangePasswordView(APIView):
    """로그인 상태에서 현재 비밀번호 확인 후 변경."""

    permission_classes = [IsAuthenticated]

    def post(self, request):
        serializer = ChangePasswordSerializer(data=request.data)
        if not serializer.is_valid():
            if "current_password" in serializer.errors:
                message = "현재 비밀번호를 입력해 주세요."
            else:
                detail = serializer.errors.get("detail")
                if isinstance(detail, list) and detail:
                    message = str(detail[0])
                elif isinstance(detail, str):
                    message = detail
                else:
                    message = "비밀번호 조건을 확인해 주세요."
            return Response({"detail": message}, status=status.HTTP_400_BAD_REQUEST)

        current_password = serializer.validated_data["current_password"]
        new_password = serializer.validated_data["new_password"]

        if not request.user.check_password(current_password):
            return Response(
                {"detail": "현재 비밀번호가 일치하지 않습니다."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        request.user.set_password(new_password)
        request.user.save()
        return Response({"detail": "비밀번호가 변경되었습니다."}, status=200)


class ConfirmPasswordView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        serializer = ConfirmPasswordSerializer(data=request.data)
        if not serializer.is_valid():
            return Response({"detail": "비밀번호 조건을 확인해 주세요"}, status=400)

        email = serializer.validated_data["email"].strip().lower()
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
            return Response({"detail": "비밀번호를 입력해 주세요."}, status=400)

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
        bank_name = str(request.data.get("bank_name", "")).strip()
        account_number = str(
            request.data.get("account_number")
            or request.data.get("bank_account")
            or ""
        ).strip()

        if not account_number:
            return Response({"error": "계좌번호를 입력해 주세요."}, status=400)
        if len(account_number) < 10:
            return Response({"error": "계좌번호를 다시 확인해 주세요."}, status=400)

        if bank_name:
            request.user.bank_account = f"{bank_name} {account_number}"
        else:
            request.user.bank_account = account_number
        request.user.save()
        return Response(
            {
                "message": "계좌 정보가 저장되었습니다.",
                "bank_account": request.user.bank_account,
            },
            status=200,
        )


class UpdatePushSettingsView(APIView):
    permission_classes = [IsAuthenticated]

    def patch(self, request):
        is_enabled = request.data.get("is_push_enabled")
        if is_enabled is None:
            return Response({"error": "설정값을 입력해 주세요."}, status=400)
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
    serializer_class = PostSerializer

    def get_queryset(self):
        return Post.objects.filter(author=self.request.user)
