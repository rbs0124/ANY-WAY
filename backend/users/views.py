from django.shortcuts import render
from rest_framework import generics
from .models import UserNotificationSettings
from .serializers import UserNotificationSettingsSerializer
from rest_framework.permissions import IsAuthenticated 

# 1. 알림 거부: 알림 설정을 보고 수정하는 API
class UserNotificationSettingsView(generics.RetrieveUpdateAPIView):
    serializer_class = UserNotificationSettingsSerializer
    permission_classes = [IsAuthenticated] # 로그인한 사람만

    # "어떤 설정을 가져올지?
    def get_object(self):
        user = self.request.user

        # '내' 설정 가져오기
        settings, created = UserNotificationSettings.objects.get_or_create(
            user=user
        )
        return settings