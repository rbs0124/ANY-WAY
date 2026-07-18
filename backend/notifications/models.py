from django.db import models
from django.conf import settings

class Notification(models.Model):
    # 1. 이 알림을 '받는' 사람
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, 
        on_delete=models.CASCADE,
        related_name='notifications' # 나중에 user.notifications로 접근 가능
    )
    # 2. 알림 '내용' (e.g., "XX님이 채팅방에 입장했습니다.")
    message = models.CharField(max_length=255)
    
    # 3. 알림 '읽음' 여부 (흐름 3에서 '읽음' 처리해야 함)
    is_read = models.BooleanField(default=False)
    
    # 4. 알림 '생성' 시간
    created_at = models.DateTimeField(auto_now_add=True)
    
    # 5. (중요!) 알림 '종류' (채팅방 알림인지, 시스템 알림인지 등)
    notification_type = models.CharField(max_length=20, default='system')
    
    # 6. (중요!) 알림이 '링크'될 대상 ID (e.g., '채팅방 ID')
    target_id = models.PositiveIntegerField(null=True, blank=True)

    def __str__(self):
        return f'{self.user.username} - {self.message[:20]}' # 관리자 페이지에서 보기 편하게
    
    class Meta:
        # 정렬 순서: '최신순'으로
        ordering = ['-created_at']


class DeviceToken(models.Model):
    """Expo Push Token 등 디바이스별 푸시 수신 주소."""

    PLATFORM_IOS = "ios"
    PLATFORM_ANDROID = "android"
    PLATFORM_WEB = "web"
    PLATFORM_CHOICES = [
        (PLATFORM_IOS, "iOS"),
        (PLATFORM_ANDROID, "Android"),
        (PLATFORM_WEB, "Web"),
    ]

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="device_tokens",
    )
    token = models.CharField(max_length=255, unique=True)
    platform = models.CharField(max_length=16, choices=PLATFORM_CHOICES)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-updated_at"]

    def __str__(self) -> str:
        return f"{self.user_id} · {self.platform} · {self.token[:24]}..."