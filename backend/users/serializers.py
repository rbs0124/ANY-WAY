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

from django.contrib.auth import get_user_model, authenticate
from rest_framework import serializers

from .models import UserNotificationSettings

User = get_user_model()


class UserDetailSerializer(serializers.ModelSerializer):
    """사용자 상세 정보 (프로필용)"""
    
    participation_count = serializers.SerializerMethodField()
    host_count = serializers.SerializerMethodField()
    
    class Meta:
        model = User
        fields = [
            'uid', 'email', 'nickname', 'auth', 
            'bell_bool', 'bank_account', 'created_at',
            'participation_count', 'host_count'
        ]
        read_only_fields = ['uid', 'email', 'created_at']
    
    def get_participation_count(self, obj):
        # participations 관계가 없으면 0 반환 (안전 처리)
        if hasattr(obj, 'participations'):
            return obj.participations.count()
        return 0
    
    def get_host_count(self, obj):
        if hasattr(obj, 'participations'):
            return obj.participations.filter(is_host=True).count()
        return 0


class VerifySerializer(serializers.Serializer):
    """인증 코드 검증 시 사용되는 시리얼라이저."""
    email = serializers.EmailField()
    code = serializers.CharField(max_length=6)


class ConfirmPasswordSerializer(serializers.Serializer):
    """비밀번호 변경(최종 확정) 요청에서 사용하는 시리얼라이저."""
    email = serializers.EmailField()
    new_password = serializers.CharField(min_length=4, max_length=12)


class UserRegistrationSerializer(serializers.Serializer):
    """간단한 회원가입 입력 검증기."""

    email = serializers.EmailField()
    password = serializers.CharField(write_only=True, min_length=4, max_length=128)

    def validate_email(self, value):
        if User.objects.filter(email=value).exists():
            raise serializers.ValidationError("이미 존재하는 이메일입니다.")
        return value

    def create(self, validated_data):
        return User.objects.create_user(
            email=validated_data["email"],
            password=validated_data["password"],
        )


class UserLoginSerializer(serializers.Serializer):
    """로그인용 Serializer"""
    
    email = serializers.EmailField()
    password = serializers.CharField(write_only=True)
    
    def validate(self, data):
        """인증 확인"""
        email = data.get('email')
        password = data.get('password')
        
        if not email or not password:
            raise serializers.ValidationError(
                "이메일과 비밀번호를 모두 입력해주세요."
            )
        
        # 이메일 도메인 확인
        if not email.endswith('@gs.anyang.ac.kr'):
            raise serializers.ValidationError(
                "학교 이메일(@gs.anyang.ac.kr)을 입력해주세요."
            )
        
        # 인증 확인 (이제 import 되어서 에러 안 남)
        user = authenticate(username=email, password=password)
        
        if not user:
            raise serializers.ValidationError(
                "아이디/비밀번호가 올바르지 않습니다."
            )
        
        data['user'] = user
        return data


class UserNotificationSettingsSerializer(serializers.ModelSerializer):
    """알림 설정 시리얼라이저."""

    class Meta:
        model = UserNotificationSettings
        exclude = ["user"]