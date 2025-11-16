import random
import re
from typing import Any, Dict, cast

from django.contrib.auth import get_user_model
from django.utils import timezone
from rest_framework import serializers, status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.throttling import AnonRateThrottle
from rest_framework.views import APIView
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer
from rest_framework_simplejwt.views import TokenObtainPairView

from .emails import send_password_reset_code_email
from .models import PasswordResetCode
from .serializers import (
    AccountDeleteSerializer,
    ConfirmPasswordSerializer,
    EmailSerializer,
    UserRegistrationSerializer,
    VerifySerializer,
)
from .throttles import LoginRateThrottle

User = get_user_model()


"""
users.views
-----------------
비밀번호 재설정(Find/Reset) 관련 API 뷰 모음입니다.

주요 책임:
- 학교 이메일 도메인(@gs.anyang.ac.kr) 검증
- 6자리 인증코드 생성 및 저장
- 인증코드 발송 / 재발송(쿨다운 적용) / 검증 / 비밀번호 변경

보안/설계 지침:
- 사용자 존재 여부는 클라이언트에 노출하면 안 됩니다. (존재하지 않는 이메일에도 성공 메시지를 반환하여 정보 유출 방지)
- 인증코드는 단기간(기본 5분)만 유효하며, 최대 시도 횟수(MAX_ATTEMPTS)를 초과하면 코드 사용 불가 처리합니다.
- 재발송은 짧은 쿨다운(기본 10초)으로 과도한 재요청을 제한합니다. 추가로 DRF throttling 적용 권장.
"""


# 학교 이메일 도메인
SCHOOL_DOMAIN = "@gs.anyang.ac.kr"
# 인증코드 유효시간(분)
CODE_EXPIRY_MINUTES = 5
# 재발송 쿨다운(초)
RESEND_COOLDOWN_SECONDS = 10
# 인증 최대 시도 횟수(잘못된 코드 입력 제한)
MAX_ATTEMPTS = 5


def _is_valid_school_email(email: str) -> bool:
    """
    이메일 형식과 학교 도메인(@gs.anyang.ac.kr) 검증.

    입력:
    - email: 사용자 입력 이메일 문자열

    출력:
    - bool: 형식이 올바르고 학교 도메인으로 끝나면 True

    주의:
    - None 또는 빈값을 허용하지 않습니다.
    - 간단한 정규식 기반 검사이므로 더 엄격한 검사가 필요하면 확장하세요.
    """
    if not email:
        return False
    email_regex = r"^[\w\.-]+@[\w\.-]+$"
    if not re.match(email_regex, email):
        return False
    return email.lower().endswith(SCHOOL_DOMAIN)


def _generate_code() -> str:
    """
    6자리 숫자 인증코드 생성.

    반환 예: '034512'
    """
    return f"{random.randint(0, 999999):06d}"


class RequestCodeView(APIView):
    """
    POST: 인증코드 요청

    요청 바디(JSON): {"email": "student@gs.anyang.ac.kr"}

    동작 요약:
    - 이메일 형식 및 학교 도메인 검증
    - 사용자가 존재하면 새로운 PasswordResetCode를 생성하고 이메일(개발환경: 콘솔)로 발송
    - 사용자가 없더라도 동일한 성공 메시지를 반환하여 사용자 존재 여부를 숨깁니다.

    응답:
    - 200: {"detail": "인증코드를 발송했습니다."}
    - 400: 입력 오류(한국어 메시지)
    """

    def post(self, request):
        serializer = EmailSerializer(data=request.data)
        if not serializer.is_valid():
            # 입력이 올바르지 않을 때 친절한 한국어 메시지 반환
            return Response(
                {"detail": "학교 이메일(@gs.anyang.ac.kr)을 입력해주세요."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        data = cast(Dict[str, Any], serializer.validated_data)
        email = data["email"]

        if not _is_valid_school_email(email):
            return Response(
                {"detail": "학교 이메일(@gs.anyang.ac.kr)을 입력해주세요."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        try:
            # 대소문자 구분 없이 이메일로 사용자 조회
            user = User.objects.get(email__iexact=email)
        except User.DoesNotExist:
            # 존재 여부를 노출하지 않음(항상 성공 메시지)
            return Response(
                {"detail": "인증코드를 발송했습니다."}, status=status.HTTP_200_OK
            )

        # 실제 사용자에 대해서만 코드 생성 및 저장
        code = _generate_code()
        PasswordResetCode.objects.create(user=user, code=code)

        # 최초 발송: resend=False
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
    """
    POST: 인증코드 검증

    요청 바디(JSON): {"email": "...", "code": "123456"}

    검증 로직 요약:
    - 이메일/코드의 기본 형식 검사
    - 가장 최근의 사용되지 않은(used=False) 코드를 가져와 만료 여부 검사
    - 시도 횟수(attempts)가 MAX_ATTEMPTS 이상이면 코드 무효화
    - 코드 불일치 시 attempts를 증가시키고 일정 횟수 초과 시 used=True로 설정
    - 성공 시 prc.verified=True로 표시

    응답:
    - 200: 인증 성공
    - 400: 잘못된 코드 / 만료 / 입력 오류 (한국어)
    """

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
                {"detail": "학교 이메일(@gs.anyang.ac.kr)을 입력해주세요."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        try:
            user = User.objects.get(email__iexact=email)
        except User.DoesNotExist:
            # 사용자 존재 여부를 클라이언트에 노출하지 않음
            return Response(
                {"detail": "인증코드가 올바르지 않거나 만료되었습니다."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        # 가장 최근의 사용되지 않은 코드만 검증 대상으로 삼음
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

        # 이미 시도 제한을 초과한 경우 강제로 사용 불가 처리
        if getattr(prc, "attempts", 0) >= MAX_ATTEMPTS:
            prc.used = True
            prc.save()
            return Response(
                {"detail": "인증코드가 올바르지 않거나 만료되었습니다."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        # 코드 비교(문자열로 비교하여 선행 0 포함 처리)
        if prc.code != str(code):
            prc.attempts = getattr(prc, "attempts", 0) + 1
            if prc.attempts >= MAX_ATTEMPTS:
                prc.used = True
            prc.save()
            return Response(
                {"detail": "인증코드가 올바르지 않거나 만료되었습니다."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        # 검증 성공: verified 플래그만 설정(사용은 ConfirmPassword 시점에 처리)
        prc.verified = True
        prc.save()
        return Response({"detail": "인증이 완료되었습니다."}, status=status.HTTP_200_OK)


class ResendCodeView(APIView):
    """
    POST: 인증코드 재발송

    동작:
    - 재발송 쿨다운(RESEND_COOLDOWN_SECONDS) 이내에는 재발송을 거부합니다.
    - 존재하지 않는 이메일에 대해서도 동일한 성공 메시지를 반환하여 정보 노출을 막습니다.
    """

    def post(self, request):
        serializer = EmailSerializer(data=request.data)
        if not serializer.is_valid():
            return Response(
                {"detail": "학교 이메일(@gs.anyang.ac.kr)을 입력해주세요."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        data = cast(Dict[str, Any], serializer.validated_data)
        email = data["email"]

        if not _is_valid_school_email(email):
            return Response(
                {"detail": "학교 이메일(@gs.anyang.ac.kr)을 입력해주세요."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        try:
            user = User.objects.get(email__iexact=email)
        except User.DoesNotExist:
            return Response(
                {"detail": "인증코드를 재발송했습니다."}, status=status.HTTP_200_OK
            )

        # 마지막 생성된 코드의 생성 시각을 확인해서 쿨다운 적용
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

        # 재발송: resend=True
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
    """
    POST: 인증 완료된 코드로 새 비밀번호 설정

    요청 바디(JSON): {"email": "...", "new_password": "abcd1234"}

    동작 요약:
    - 이메일/새 비밀번호 유효성 검사(시리얼라이저에서 4~12자 등 조건 검사)
    - verified=True이고 used=False인 가장 최근 코드를 확인하여 만료/무효 검사
    - 비밀번호 변경 성공 시 해당 코드를 used=True로 표시(재사용 방지)
    """

    def post(self, request):
        serializer = ConfirmPasswordSerializer(data=request.data)
        if not serializer.is_valid():
            return Response(
                {"detail": "비밀번호 조건을 확인해주세요"},
                status=status.HTTP_400_BAD_REQUEST,
            )

        data = cast(Dict[str, Any], serializer.validated_data)
        email = data["email"]

        new_password = data["new_password"]

        if not _is_valid_school_email(email):
            return Response(
                {"detail": "학교 이메일(@gs.anyang.ac.kr)을 입력해주세요."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        try:
            user = User.objects.get(email__iexact=email)
        except User.DoesNotExist:
            return Response(
                {"detail": "비밀번호 재설정에 실패했습니다."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        # 검증 완료(verified=True)된 가장 최근의 코드만 허용
        prc = (
            PasswordResetCode.objects.filter(user=user, verified=True, used=False)
            .order_by("-created_at")
            .first()
        )
        if not prc or prc.is_expired(CODE_EXPIRY_MINUTES):
            return Response(
                {"detail": "인증코드가 올바르지 않거나 만료되었습니다."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        # 비밀번호 설정 및 사용자 저장
        user.set_password(new_password)
        user.save()

        # 한 번 사용한 코드는 재사용 불가로 처리
        prc.used = True
        prc.verified = False
        prc.save()

        return Response({"detail": "비밀번호 재설정 완료"}, status=status.HTTP_200_OK)


class RegisterView(APIView):
    """
    간단한 회원가입 엔드포인트

    요청 바디(JSON): {"email": "...", "password": "..."}

    현재는 기본적인 생성만 수행합니다. 실제 서비스에서는 이메일 확인, 비밀번호 정책,
    중복 가입 방지(학교 도메인 제한) 등을 추가로 고려해야 합니다.
    """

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
    """
    이메일(email) 필드를 사용해 토큰을 발급하도록 TokenObtainPairSerializer를 확장합니다.

    기본 TokenObtainPairSerializer는 사용자 모델의 `USERNAME_FIELD`를 사용합니다.
    본 프로젝트에서는 이메일을 username으로 사용하고 있으므로 클래스 속성으로
    `username_field = 'email'`을 설정합니다. 이로써 요청 필드는 {"email": "..", "password": ".."}
    형태가 됩니다.
    """

    username_field = "email"

    def validate(self, attrs: dict[str, Any]) -> dict[str, Any]:
        """
        이메일/비밀번호로 직접 인증을 수행하고 토큰을 반환합니다.

        기본 동작은 authenticate()에 의존하지만, 프로젝트에서 이메일을 주요 식별자
        로 사용하므로 명시적으로 이메일로 사용자 조회 후 비밀번호를 확인합니다.

        반환 형식은 simplejwt의 기본과 동일합니다: {"refresh": "..", "access": ".."}
        """
        email = attrs.get("email")
        password = attrs.get("password")

        if email is None or password is None:
            raise serializers.ValidationError(
                {"detail": "이메일과 비밀번호를 모두 입력해주세요."}
            )

        try:
            user = User.objects.get(email__iexact=email)
        except User.DoesNotExist:
            raise serializers.ValidationError(
                {"detail": "No active account found with the given credentials"}
            )

        if not user.check_password(password) or not user.is_active:
            # 기본 simplejwt 메시지와 동일한 형태로 응답
            raise serializers.ValidationError(
                {"detail": "No active account found with the given credentials"}
            )

        token = self.get_token(user)

        data = {
            "refresh": str(token),
            "access": str(getattr(token, "access_token")),  # pyright: ignore[reportAttributeAccessIssue]
        }

        # 선택적으로 사용자 정보를 반환하고 싶으면 여기에 추가
        # data.update({"email": user.email})

        return data


class EmailTokenObtainPairView(TokenObtainPairView):
    """
    이메일 기반 토큰 발급 뷰.

    요청 예: POST /api/token/ {"email": "student@gs.anyang.ac.kr", "password": "secret"}
    응답: access/refresh 토큰 페어(JSON)
    """

    serializer_class = EmailTokenObtainPairSerializer
    # 로그인 시도에 대해 이메일 단위/아이피 단위 제한을 적용
    throttle_classes = [LoginRateThrottle, AnonRateThrottle]


class AccountDeleteView(APIView):
    """
    POST: 인증된 사용자의 계정 삭제(탈퇴) 처리

    요청 바디(JSON): {"password": "현재비밀번호"}

    동작:
    - 요청자는 반드시 인증된 사용자여야 합니다 (JWT 등).
    - 전달된 비밀번호가 현재 사용자의 비밀번호와 일치하면 계정을 비활성화하고
      메일/로그 등의 후처리를 수행합니다.
    - 비밀번호가 틀리면 400과 한국어 오류 메시지를 반환합니다.

    주의:
    - 실제 운영에서는 DB 연관 데이터(게시물, 댓글 등)에 대한 정책(삭제/익명화/외래키 제약)
      을 반드시 검토해야 합니다. 여기서는 안전한 'soft delete' 전략을 사용합니다.
    """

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

        # 비밀번호 검증
        if not user.check_password(password):
            return Response(
                {"detail": "비밀번호가 올바르지 않습니다."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        # soft delete: 계정을 비활성화하고 비밀번호를 unusable로 만듭니다.
        # 이메일은 재사용을 방지하기 위해 변경합니다.
        try:
            user.is_active = False
            user.set_unusable_password()
            # 이메일 중복 방지를 위해 고유한 접미사를 붙입니다.
            user.email = (
                f"deleted+{user.pk}+{int(timezone.now().timestamp())}@deleted.local"
            )
            # username 필드가 email을 기반으로 하는 경우 함께 변경합니다.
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
