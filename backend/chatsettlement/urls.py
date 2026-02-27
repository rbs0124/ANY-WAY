# chatsettlement/urls.py
# chatsettlement 앱의 API 엔드포인트 URL 라우팅을 정의하는 파일입니다.

from django.urls import path, include  # URL 패턴 정의를 위한 함수들
from rest_framework.routers import DefaultRouter  # 뷰셋 라우팅을 위한 라우터 클래스

from .views import ChatRoomViewSet, SettlementHistoryViewSet  # 뷰셋 클래스들

# router는 뷰셋을 URL 패턴으로 자동 매핑하는 라우터 객체입니다.
router = DefaultRouter()
# 채팅방 관련 뷰셋을 등록하는 라우팅 설정입니다.
router.register(r"rooms", ChatRoomViewSet, basename="chat-room")
# 정산 히스토리 관련 뷰셋을 등록하는 라우팅 설정입니다.
router.register(r"histories", SettlementHistoryViewSet, basename="settlement-history")

urlpatterns = [
    # router가 생성한 URL 패턴들을 포함시키는 설정입니다.
    path("", include(router.urls)),
]
