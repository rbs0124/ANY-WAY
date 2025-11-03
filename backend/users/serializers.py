from rest_framework import serializers
from django.contrib.auth.models import User


# TODO: 실제 로그인 방식이 결정되면 구현
# 가능한 로그인 방식들:
# 1. 사용자명 + 비밀번호
# 2. 이메일 + 비밀번호  
# 3. 전화번호 + 비밀번호
# 4. 소셜 로그인 (Google, Kakao, Apple)
# 5. OTP 인증

class UserSerializer(serializers.ModelSerializer):
    """
    사용자 정보를 직렬화하는 시리얼라이저
    TODO: 실제 회원가입 필드가 결정되면 구현
    """
    class Meta:
        model = User
        fields = '__all__'  # TODO: 실제 필요한 필드만 선택


class UserLoginSerializer(serializers.Serializer):
    """
    사용자 로그인을 위한 시리얼라이저
    TODO: 로그인 방식이 결정되면 구현
    """
    pass  # TODO: 실제 로그인 필드 구현


class UserProfileSerializer(serializers.ModelSerializer):
    """
    사용자 프로필 정보 시리얼라이저
    TODO: 프로필 필드가 결정되면 구현
    """
    class Meta:
        model = User
        fields = '__all__'  # TODO: 실제 필요한 필드만 선택
