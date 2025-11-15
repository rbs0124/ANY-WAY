from rest_framework import serializers
# ... (기존 UserSerializer, LoginSerializer 등) ...
from .models import UserNotificationSettings # (import 추가)

# (1. 알림 거부) '알림 설정' 번역기
class UserNotificationSettingsSerializer(serializers.ModelSerializer):
    class Meta:
        model = UserNotificationSettings
        # 'user' 필드는 제외 (로그인한 유저 정보로 '자동' 처리)
        exclude = ['user']