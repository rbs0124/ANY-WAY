from django.db import models
from django.conf import settings

# ... (기존 User 모델 코드) ...

# (1. 알림 거부) 유저의 '알림 설정'을 저장할 뼈대
class UserNotificationSettings(models.Model):
    # '이 설정'이 누구건지 1:1로 연결
    user = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='notification_settings' # user.notification_settings로 접근
    )
    
    # (흐름 2) 다양한 알림 on/off 바
    allow_chat_messages = models.BooleanField(default=True) # '메세지 알림'
    allow_joins_leaves = models.BooleanField(default=True)  # '참여/이탈 알림'
    allow_departure = models.BooleanField(default=True)     # '출발 대비/출발 알림'
    allow_payment = models.BooleanField(default=True)       # '입금 요청 알림'

    def __str__(self):
        return f"{self.user.username}'s Settings"