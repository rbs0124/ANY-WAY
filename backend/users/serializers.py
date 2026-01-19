"""
users.serializers
------------------
비밀번호 재설정 및 간단한 회원가입에서 사용하는 DRF 직렬화기(Serializers).

목적:
- 입력 데이터 유효성 검증을 단순하고 명확하게 수행합니다.
- 뷰(View)에서 복잡한 파싱/검증 로직을 분리하여 가독성과 재사용성을 높입니다.

주의:
- 비즈니스 규칙(예: 이메일 도메인 체크, 인증코드 만료)은 뷰 또는 모델 쪽에서 처리합니다.
"""

from django.contrib.auth import get_user_model
from rest_framework import serializers

from .models import UserNotificationSettings

User = get_user_model()


class EmailSerializer(serializers.Serializer):
    """
    이메일 입력 전용 시리얼라이저.

    사용처: 인증코드 요청(request) 및 재발송(resend) 엔드포인트에서 단순 이메일 유효성 검사에 사용.
    필드:
    - email: RFC-호환 이메일 형식 검사
    """

    email = serializers.EmailField()


class VerifySerializer(serializers.Serializer):
    """
    인증 코드 검증 시 사용되는 시리얼라이저.

    필드:
    - email: 이메일 (EmailSerializer와 동일한 형식)
    - code: 6자리 인증코드 문자열(선행 0 허용)
    """

    email = serializers.EmailField()
    code = serializers.CharField(max_length=6)


class ConfirmPasswordSerializer(serializers.Serializer):
    """
    비밀번호 변경(최종 확정) 요청에서 사용하는 시리얼라이저.

    - new_password는 최소/최대 길이(4~12)를 검증합니다. 추가 정책(대문자/숫자 요구 등)은
      필요 시 여기서 확장하세요.
    """

    email = serializers.EmailField()
    new_password = serializers.CharField(min_length=4, max_length=12)


class UserRegistrationSerializer(serializers.Serializer):
    """
    간단한 회원가입 입력 검증기.

    - write_only로 비밀번호를 받으며 create()를 통해 실제 User를 생성합니다.
    - 실제 서비스에서는 이메일 중복 검사, 이메일 소유 확인(확인 메일) 등을 추가 권장.
    """

    email = serializers.EmailField()
    password = serializers.CharField(write_only=True, min_length=4, max_length=128)

    def validate_email(self, value):
        """
        이메일 중복 검사.
        - 이미 가입된 이메일인지 확인 (is_active 여부 무관 -> 중복으로 간주하고 에러 리턴)
        - 단, '탈퇴한 회원(is_active=False)'이고, 이메일이 아직 변경되지 않은 상태라면? 
          (이전 로직에서는 이메일 변경 처리했으나, 혹시 남아있다면 여기서 처리 가능)
        """
        if User.objects.filter(email=value).exists():
            # 만약 inactive 유저가 남아있다면 재가입 허용 로직을 넣을 수도 있음.
            # 여기서는 우선 단순 중복 에러 발생.
            raise serializers.ValidationError("이미 존재하는 이메일입니다.")
        return value

    def create(self, validated_data):

        """
        User 생성 로직.

        입력: validated_data dict
        출력: 생성된 User 인스턴스

        보안/주의:
        - 이메일을 username으로 설정합니다(프로젝트 기존 관례에 따름).
        - 비밀번호는 create_user()를 사용하여 해싱 저장됩니다.
        """
        return User.objects.create_user(
            email=validated_data["email"],
            password=validated_data["password"],
        )


class AccountDeleteSerializer(serializers.Serializer):
    """
    계정 삭제 요청에서 사용하는 시리얼라이저.

    클라이언트는 현재 비밀번호만 전송하면 됩니다. 서버는 인증된 사용자와
    전달된 비밀번호를 비교하여 일치하면 탈퇴 처리를 수행합니다.
    """

    password = serializers.CharField(write_only=True, min_length=4, max_length=128)


class UserNotificationSettingsSerializer(serializers.ModelSerializer):
    """
    알림 설정 시리얼라이저.

    사용처: 사용자의 알림 설정 조회 및 수정 API에서 사용.
    """

    class Meta:
        model = UserNotificationSettings
        exclude = ["user"]
