# chatsettlement/permissions.py
# 채팅방 및 정산 관련 엔드포인트 접근 권한을 정의하는 파일입니다.

from rest_framework.permissions import BasePermission  # 기본 권한 클래스


class IsChatRoomParticipant(BasePermission):
    """
    요청 사용자가 해당 채팅방의 참여자인지 확인하는 권한 클래스입니다.
    """

    def has_object_permission(self, request, view, obj) -> bool:
        """
        객체 단위 권한을 검사하는 메서드입니다.
        """
        # user는 요청을 보낸 사용자 객체입니다.
        user = request.user
        # chat_room은 현재 검사 대상이 되는 채팅방 객체입니다.
        chat_room = obj
        if not user.is_authenticated:
            print(f"DEBUG: User not authenticated for chat room {chat_room.id}")
            return False
        # 참여자 목록에 사용자가 포함되어 있는지 여부를 반환하는 불리언입니다.
        is_participant = chat_room.participants.filter(user=user, left_at__isnull=True).exists()
        if not is_participant:
            print(f"DEBUG: User {user.id} is not a participant in chat room {chat_room.id}")
        return is_participant
