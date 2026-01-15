from rest_framework import generics
from rest_framework.permissions import AllowAny # '임시' 로그인용
from django.contrib.auth import get_user_model # '임시' 유저(id=1)용
from .models import Notification
from .serializers import NotificationSerializer

# (임시) '정산' 때 썼던 '1번 유저(admin)' 강제 소환
def get_temporary_test_user():
    try:
        return get_user_model().objects.get(id=1)
    except get_user_model().DoesNotExist:
        return None

# --- API 1: 알림 '목록' 보기 (GET) ---
class NotificationListView(generics.ListAPIView):
    serializer_class = NotificationSerializer
    permission_classes = [AllowAny] # '임시'로 누구나

    def get_queryset(self):
        # (임시) 1번 유저(admin)를 '가정'
        test_user = get_temporary_test_user()
        if test_user:
            # "1번 유저의" 알림 "전부"를 "최신순" 요청
            return Notification.objects.filter(user=test_user)
        return Notification.objects.none() # 1번 유저 없으면 빈 거 요청

# --- API 2: 알림 '읽음' 처리 (PATCH) ---
# (e.g., /api/notifications/5/read/ 로 PATCH 요청)
class NotificationMarkAsReadView(generics.UpdateAPIView):
    serializer_class = NotificationSerializer
    permission_classes = [AllowAny] # '임시'로 누구나
    
    # PATCH 요청만 허용 (PUT, DELETE 등은 막기)
    http_method_names = ['patch']

    def get_queryset(self):
        # (임시) 1번 유저(admin)를 '가정'
        test_user = get_temporary_test_user()
        if test_user:
            # "1번 유저의" 알림 '전부'
            return Notification.objects.filter(user=test_user)
        return Notification.objects.none()

    # '수정(Update)'이 일어날 때 '강제로' 끼어들기
    def perform_update(self, serializer):
        # 프론트가 뭘 보냈든 '상관없이' 걍 '읽음(True)'으로 저장
        serializer.save(is_read=True)