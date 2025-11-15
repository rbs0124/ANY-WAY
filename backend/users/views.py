from django.shortcuts import render

# ... (기존 LoginView, RegisterView 등) ...
from rest_framework import generics
from .models import UserNotificationSettings
from .serializers import UserNotificationSettingsSerializer
# (수정) 'IsAuthenticated' 대신 'AllowAny' (누구나) 가져오기
from rest_framework.permissions import AllowAny 
# (수정) '1번 유저(admin)' 강제 소환용
from django.contrib.auth import get_user_model

# 1. 알림 거부: 알림 설정을 보고 수정하는 API
class UserNotificationSettingsView(generics.RetrieveUpdateAPIView):
    serializer_class = UserNotificationSettingsSerializer
    #permission_classes = [IsAuthenticated] # 로그인한 사람만
    # (수정) '자물쇠'를 '임시'로 해제
    permission_classes = [AllowAny]

    # "어떤 설정을 가져올지?
    def get_object(self):
        # (임시) '1번 유저(admin)'를 강제로 가져오기
        try:
            test_user = get_user_model().objects.get(id=1)
        except get_user_model().DoesNotExist:
            # (예외처리) 1번 유저 없으면 걍 에러 내기 (테스트용)
            raise Exception("Test user (id=1) not found! 'admin' 페이지에서 'admin' 계정(id=1)을 만들어주세요!")

        # 1번 유저(test_user)의 설정 가져오기
        settings, created = UserNotificationSettings.objects.get_or_create(
            user=test_user
        )
        return settings

    # 수정(Update)이 완료되면 저장됨 (흐름 3)
    # (RetrieveUpdateAPIView가 알아서 저장해 줘서 추가 코드 필요 없음)