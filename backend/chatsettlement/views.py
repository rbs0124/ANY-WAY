"""
chatsettlement/views.py

플로우차트(채팅/결제/정산) 기준으로 동작하는 REST API 뷰셋을 제공합니다.
"""

from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

import logging
import requests
from django.conf import settings

from .models import (
    ChatParticipant,
    ChatRoom,
    ChatRoomStatus,
    Message,
    ParticipantRole,
)
from .permissions import IsChatRoomParticipant
from .serializers import (
    ChatRoomCreateSerializer,
    ChatRoomSerializer,
    ConfirmShareSerializer,
    MessageSerializer,
    SettlementHistorySerializer,
    SettlementSerializer,
    StartSettlementSerializer,
    UploadProofSerializer,
)
from .services import (
    auto_close_settlement_service,
    confirm_share_service,
    start_settlement_service,
    upload_transfer_proof_service,
)

logger = logging.getLogger(__name__)


def broadcast_chat_message(chat_room_id: int, message_payload: dict) -> None:
    """
    Node socket 서버(/events)로 chat.message 이벤트를 보냅니다.
    payload: { chat_room_id, message: MessageSerializer dict }
    """
    try:
        url = f"{settings.SOCKET_SERVER_URL.rstrip('/')}/events"
        requests.post(
            url,
            json={
                "event": "chat.message",
                "payload": {
                    "chat_room_id": chat_room_id,
                    "message": message_payload,
                },
            },
            timeout=2,
        )
    except Exception as exc:
        logger.warning("Socket chat.message broadcast failed: %s", exc)


def _create_system_message(chat_room: ChatRoom, content: str) -> None:
    """
    시스템 안내 메시지를 채팅방에 기록합니다.
    """
    # sender_participant는 시스템 메시지에서도 FK 제약을 맞추기 위해 첫 참여자를 사용합니다.
    sender_participant = chat_room.participants.order_by("joined_at", "id").first()
    if sender_participant is None:
        return
    Message.objects.create(
        chat_room=chat_room,
        sender_participant=sender_participant,
        sender_name="SYSTEM",
        content=content,
        is_system_message=True,
    )


class ChatRoomViewSet(viewsets.ModelViewSet):
    """
    채팅방/정산 플로우용 ViewSet입니다.

    기본 엔드포인트:
    - GET/POST    /api/chat/rooms/
    - GET         /api/chat/rooms/{id}/

    액션:
    - POST        /api/chat/rooms/{id}/join/
    - POST        /api/chat/rooms/{id}/leave/
    - GET/POST    /api/chat/rooms/{id}/messages/
    - POST        /api/chat/rooms/{id}/settlement/start/
    - POST        /api/chat/rooms/{id}/settlement/upload-proof/
    - POST        /api/chat/rooms/{id}/settlement/confirm/
    - POST        /api/chat/rooms/{id}/settlement/force-close/   (테스트/운영용)
    """

    queryset = ChatRoom.objects.all().select_related("created_by")
    serializer_class = ChatRoomSerializer
    permission_classes = [IsAuthenticated]

    def get_serializer_class(self):
        if self.action == "create":
            return ChatRoomCreateSerializer
        return super().get_serializer_class()

    def get_permissions(self):
        # 객체 단위 접근은 참여자만 허용
        if self.action in {
            "retrieve",
            "messages",
            "leave",
            "start_settlement",
            "upload_proof",
            "confirm_share",
            "force_close",
        }:
            return [IsAuthenticated(), IsChatRoomParticipant()]
        return [IsAuthenticated()]

    def perform_create(self, serializer):
        """
        공고 작성자(=created_by)가 채팅방 생성과 동시에 OWNER로 입장합니다.
        """
        chat_room: ChatRoom = serializer.save(created_by=self.request.user)
        nickname = serializer.validated_data.get("creator_nickname") or str(
            getattr(self.request.user, "nickname", "") or getattr(self.request.user, "email", "") or "방장"
        )
        ChatParticipant.objects.create(
            chat_room=chat_room,
            user=self.request.user,
            nickname=nickname,
            role=ParticipantRole.OWNER,
        )
        _create_system_message(chat_room, "채팅방이 생성되었습니다.")

    @action(detail=True, methods=["post"], url_path="join")
    def join(self, request, pk=None):
        """
        사용자가 채팅방에 입장합니다.
        """
        chat_room = self.get_object()
        # 정산이 완료되었거나 강제 종료된 방에는 입장할 수 없습니다.
        if chat_room.room_status in [ChatRoomStatus.SETTLED, ChatRoomStatus.FORCE_CLOSED]:
            return Response(
                {"detail": "이미 종료된 채팅방입니다."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        # 출발 시간이 지난 이후에는 신규 입장을 제한합니다.
        if chat_room.departure_time <= timezone.now():
            return Response(
                {"detail": "출발 시간이 지난 후에는 새로 입장할 수 없습니다."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if chat_room.participants.filter(user=request.user, left_at__isnull=True).exists():
            return Response({"detail": "이미 채팅방에 참여 중입니다."}, status=status.HTTP_200_OK)

        nickname = str(request.data.get("nickname", "")).strip()
        if not nickname:
            nickname = str(getattr(request.user, "nickname", "") or getattr(request.user, "email", "") or "사용자")

        participant = ChatParticipant.objects.create(
            chat_room=chat_room,
            user=request.user,
            nickname=nickname,
            role=ParticipantRole.MEMBER,
        )
        _create_system_message(chat_room, f"{participant.nickname} 님이 입장했습니다.")
        return Response(ChatRoomSerializer(chat_room, context={"request": request}).data, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=["post"], url_path="leave")
    def leave(self, request, pk=None):
        """
        사용자가 채팅방에서 퇴장합니다.
        - 정산 진행 중에는 can_leave=False일 수 있으며, 그 경우 퇴장 불가
        """
        chat_room = self.get_object()
        participant = get_object_or_404(
            ChatParticipant,
            chat_room=chat_room,
            user=request.user,
            left_at__isnull=True,
        )
        if not participant.can_leave:
            return Response(
                {"detail": "현재는 퇴장할 수 없습니다. (정산 진행 중)"},
                status=status.HTTP_400_BAD_REQUEST,
            )
        participant.left_at = timezone.now()
        participant.save(update_fields=["left_at"])
        _create_system_message(chat_room, f"{participant.nickname} 님이 퇴장했습니다.")
        return Response(status=status.HTTP_204_NO_CONTENT)

    @action(detail=True, methods=["get", "post"], url_path="messages")
    def messages(self, request, pk=None):
        """
        특정 채팅방의 메시지 목록을 조회하거나, 현재 사용자가 새 메시지를 보내는 액션입니다.
        - GET  : 메시지 목록 조회
        - POST : 새 메시지 전송
        """
        chat_room = self.get_object()

        if request.method.lower() == "get":
            messages_qs = chat_room.messages.all().order_by("sent_at", "id")
            page = self.paginate_queryset(messages_qs)
            if page is not None:
                serializer = MessageSerializer(page, many=True)
                return self.get_paginated_response(serializer.data)

            serializer = MessageSerializer(messages_qs, many=True)
            return Response(serializer.data, status=status.HTTP_200_OK)

        if chat_room.room_status in [ChatRoomStatus.SETTLED, ChatRoomStatus.FORCE_CLOSED]:
            return Response(
                {"detail": "이미 종료된 채팅방에서는 메시지를 보낼 수 없습니다."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        content = str(request.data.get("content", "")).strip()
        if not content:
            return Response({"detail": "메시지 내용이 비어 있습니다."}, status=status.HTTP_400_BAD_REQUEST)

        sender_participant = get_object_or_404(
            ChatParticipant,
            chat_room=chat_room,
            user=request.user,
            left_at__isnull=True,
        )

        message = Message.objects.create(
            chat_room=chat_room,
            sender_participant=sender_participant,
            sender_name=sender_participant.nickname,
            content=content,
            is_system_message=False,
        )
        data = MessageSerializer(message).data
        broadcast_chat_message(chat_room.id, data)
        return Response(data, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=["post"], url_path="settlement/start")
    def start_settlement(self, request, pk=None):
        """
        결제자(보통 방장)가 총액과 정산 대상 참여자 목록을 입력하여 정산을 시작합니다.
        """
        chat_room = self.get_object()
        payer_participant = get_object_or_404(
            ChatParticipant,
            chat_room=chat_room,
            user=request.user,
            left_at__isnull=True,
        )
        if payer_participant.role != ParticipantRole.OWNER:
            return Response(
                {"detail": "방장(결제자)만 정산을 시작할 수 있습니다."},
                status=status.HTTP_403_FORBIDDEN,
            )

        serializer = StartSettlementSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        settlement = start_settlement_service(
            chat_room=chat_room,
            payer_participant=payer_participant,
            total_amount=serializer.validated_data["total_amount"],
            participant_ids=serializer.validated_data["participant_ids"],
        )
        _create_system_message(
            chat_room,
            "출발 시간이 되었습니다. 결제자는 최종 결제금액을 입력해 정산을 시작해주세요.",
        )
        _create_system_message(
            chat_room,
            "동승자는 입금 후 캡처 이미지를 업로드해주세요. 결제자가 확인하면 퇴장할 수 있습니다.",
        )
        return Response(SettlementSerializer(settlement).data, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=["post"], url_path="settlement/upload-proof")
    def upload_proof(self, request, pk=None):
        """
        동승자가 입금 캡처를 업로드합니다.
        """
        chat_room = self.get_object()
        serializer = UploadProofSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        share = upload_transfer_proof_service(
            chat_room=chat_room,
            user=request.user,
            image=serializer.validated_data["image"],
        )
        _create_system_message(
            chat_room,
            f"{share.participant.nickname} 님이 입금 캡처를 업로드했습니다. 결제자는 확인해주세요.",
        )
        return Response({"detail": "업로드 완료"}, status=status.HTTP_200_OK)

    @action(detail=True, methods=["post"], url_path="settlement/confirm")
    def confirm_share(self, request, pk=None):
        """
        결제자가 특정 참여자의 입금을 확인합니다.
        """
        chat_room = self.get_object()
        serializer = ConfirmShareSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        share = confirm_share_service(
            chat_room=chat_room,
            payer_user=request.user,
            share_id=serializer.validated_data["share_id"],
        )
        _create_system_message(chat_room, f"{share.participant.nickname} 님의 입금이 확인되었습니다.")
        if chat_room.room_status == ChatRoomStatus.SETTLED:
            _create_system_message(chat_room, "모든 정산이 완료되었습니다. 채팅방이 종료됩니다.")
        return Response({"detail": "확인 완료"}, status=status.HTTP_200_OK)

    @action(detail=True, methods=["get"], url_path="settlement")
    def retrieve_settlement(self, request, pk=None):
        """
        현재 채팅방의 정산 상태 및 참가자별 정산 정보를 조회합니다.
        - 결제자 화면에서 미확인 사용자 리스트 등을 보여줄 때 사용합니다.
        """
        chat_room = self.get_object()
        settlement = getattr(chat_room, "settlement", None)
        if settlement is None:
            return Response(
                {"detail": "이 채팅방에는 아직 정산 정보가 없습니다."},
                status=status.HTTP_404_NOT_FOUND,
            )
        serializer = SettlementSerializer(settlement)
        return Response(serializer.data, status=status.HTTP_200_OK)

    @action(detail=True, methods=["post"], url_path="settlement/force-close")
    def force_close(self, request, pk=None):
        """
        테스트/운영 편의를 위한 강제 종료 엔드포인트입니다.
        (실서비스에서는 Celery/cron으로 2시간 타이머를 붙이는 것을 권장)
        """
        chat_room = self.get_object()
        auto_close_settlement_service(chat_room)
        _create_system_message(chat_room, "정산이 강제 종료되었습니다.")
        return Response({"detail": "강제 종료 완료"}, status=status.HTTP_200_OK)


class SettlementHistoryViewSet(viewsets.ReadOnlyModelViewSet):
    """
    채팅방 폭파 후 사용자가 조회할 수 있는 정산 히스토리 조회용 ViewSet입니다.
    """

    serializer_class = SettlementHistorySerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        return self.request.user.settlement_histories.all().order_by("-created_at", "-id")
