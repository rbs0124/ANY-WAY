"""
chatsettlement/views.py

플로우차트(채팅/결제/정산) 기준으로 동작하는 REST API 뷰셋을 제공합니다.
"""

from django.shortcuts import get_object_or_404
from django.core.exceptions import ValidationError
from django.utils import timezone
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

import logging

from notifications.services import create_notification

from .models import (
    ChatParticipant,
    ChatRoom,
    ChatRoomStatus,
    Message,
    ParticipantRole,
    SettlementShare,
)
from .permissions import IsChatRoomParticipant
from .serializers import (
    ChatRoomCreateSerializer,
    ChatRoomSerializer,
    ConfirmShareSerializer,
    KickParticipantSerializer,
    MessageSerializer,
    SettlementHistorySerializer,
    SettlementSerializer,
    StartSettlementSerializer,
    UploadProofSerializer,
)
from .services import (
    auto_close_settlement_service,
    confirm_share_service,
    broadcast_chat_message_payload,
    broadcast_chat_participants_updated,
    count_active_chat_participants,
    depart_chat_room_service,
    format_chat_join_message,
    format_chat_leave_message,
    format_deposit_confirm_request_notification,
    format_settlement_payment_message,
    get_user_student_id,
    kick_participant_service,
    validate_force_kick_cooldown,
    parse_bank_account_storage,
    publish_system_message,
    resolve_chat_room_max_members,
    start_settlement_service,
    upload_transfer_proof_service,
)

logger = logging.getLogger(__name__)


class ChatRoomViewSet(viewsets.ModelViewSet):
    """
    채팅방/정산 플로우용 ViewSet입니다.

    기본 엔드포인트:
    - GET/POST    /api/chat/rooms/
    - GET         /api/chat/rooms/{id}/

    액션:
    - POST        /api/chat/rooms/{id}/join/
    - POST        /api/chat/rooms/{id}/leave/
    - POST        /api/chat/rooms/{id}/kick/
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
            "kick",
            "depart",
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
        publish_system_message(chat_room, "채팅방이 생성되었습니다.")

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
        if chat_room.departed_at is not None:
            return Response(
                {"detail": "이미 출발한 채팅방에는 입장할 수 없습니다."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if chat_room.participants.filter(user=request.user, left_at__isnull=True).exists():
            return Response({"detail": "이미 채팅방에 참여 중입니다."}, status=status.HTTP_200_OK)

        try:
            validate_force_kick_cooldown(chat_room, request.user)
        except ValidationError as exc:
            message = (
                exc.messages[0]
                if getattr(exc, "messages", None)
                else str(exc)
            )
            return Response({"detail": message}, status=status.HTTP_400_BAD_REQUEST)

        nickname = str(request.data.get("nickname", "")).strip()
        if not nickname:
            nickname = str(getattr(request.user, "nickname", "") or getattr(request.user, "email", "") or "사용자")

        participant = ChatParticipant.objects.create(
            chat_room=chat_room,
            user=request.user,
            nickname=nickname,
            role=ParticipantRole.MEMBER,
        )
        student_id = get_user_student_id(request.user)
        current_count = count_active_chat_participants(chat_room)
        max_members = resolve_chat_room_max_members(chat_room)
        join_message = format_chat_join_message(
            student_id,
            current_count,
            max_members,
        )
        publish_system_message(chat_room, join_message)
        broadcast_chat_participants_updated(chat_room)
        from notifications.constants import NOTIFICATION_TYPE_CHAT
        from notifications.helpers import notify_chat_room_members

        notify_chat_room_members(
            chat_room,
            message=join_message[:255],
            notification_type=NOTIFICATION_TYPE_CHAT,
            kind="joins_leaves",
            exclude_user_ids={request.user.id},
        )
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
            active_count = chat_room.participants.filter(left_at__isnull=True).count()
            solo_after_depart = (
                chat_room.departed_at is not None and active_count <= 1
            )
            if not solo_after_depart:
                return Response(
                    {"detail": "현재는 퇴장할 수 없습니다. (정산 진행 중)"},
                    status=status.HTTP_400_BAD_REQUEST,
                )
        participant.left_at = timezone.now()
        participant.save(update_fields=["left_at"])
        student_id = get_user_student_id(request.user)
        current_count = count_active_chat_participants(chat_room)
        max_members = resolve_chat_room_max_members(chat_room)
        leave_message = format_chat_leave_message(
            student_id,
            current_count,
            max_members,
        )
        publish_system_message(chat_room, leave_message)
        broadcast_chat_participants_updated(chat_room)
        from notifications.constants import NOTIFICATION_TYPE_CHAT
        from notifications.helpers import notify_chat_room_members

        notify_chat_room_members(
            chat_room,
            message=leave_message[:255],
            notification_type=NOTIFICATION_TYPE_CHAT,
            kind="joins_leaves",
            exclude_user_ids={request.user.id},
        )
        return Response(status=status.HTTP_204_NO_CONTENT)

    @action(detail=True, methods=["post"], url_path="kick")
    def kick(self, request, pk=None):
        """
        방장이 다른 참여자를 채팅방에서 강제 퇴장시킵니다. (출발 전만 가능)
        """
        chat_room = self.get_object()
        owner_participant = get_object_or_404(
            ChatParticipant,
            chat_room=chat_room,
            user=request.user,
            left_at__isnull=True,
            role=ParticipantRole.OWNER,
        )
        serializer = KickParticipantSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        try:
            target = kick_participant_service(
                chat_room,
                owner_participant,
                serializer.validated_data["participant_id"],
            )
        except ValidationError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_400_BAD_REQUEST)

        student_id = get_user_student_id(target.user)
        current_count = count_active_chat_participants(chat_room)
        max_members = resolve_chat_room_max_members(chat_room)
        leave_message = format_chat_leave_message(
            student_id,
            current_count,
            max_members,
        )
        publish_system_message(chat_room, leave_message)
        broadcast_chat_participants_updated(chat_room)

        if chat_room.ride_post_id:
            members_to_notify = [
                cp.user
                for cp in ChatParticipant.objects.filter(
                    chat_room=chat_room,
                    left_at__isnull=True,
                ).select_related("user")
            ]
            members_to_notify.append(target.user)
            seen_user_ids = set()
            for member in members_to_notify:
                if member.id in seen_user_ids:
                    continue
                seen_user_ids.add(member.id)
                create_notification(
                    user=member,
                    message=leave_message,
                    notification_type="chat",
                    target_id=chat_room.id,
                    kind="joins_leaves",
                )

        return Response(status=status.HTTP_204_NO_CONTENT)

    @action(detail=False, methods=["get"], url_path="active-departure")
    def active_departure(self, request):
        """
        출발 후 정산이 끝나기 전, 사용자가 묶여 있는 채팅방을 반환합니다.
        """
        participant = (
            ChatParticipant.objects.filter(
                user=request.user,
                left_at__isnull=True,
                chat_room__departed_at__isnull=False,
            )
            .exclude(
                chat_room__room_status__in=[
                    ChatRoomStatus.SETTLED,
                    ChatRoomStatus.FORCE_CLOSED,
                ]
            )
            .select_related("chat_room")
            .order_by("-chat_room__departed_at")
            .first()
        )

        if participant is None:
            return Response({"active": False}, status=status.HTTP_200_OK)

        room = participant.chat_room
        active_count = ChatParticipant.objects.filter(
            chat_room=room,
            left_at__isnull=True,
        ).count()
        if active_count <= 1:
            return Response(
                {
                    "active": False,
                    "solo_stuck": True,
                    "room_id": room.id,
                    "ride_post_id": room.ride_post_id,
                },
                status=status.HTTP_200_OK,
            )

        return Response(
            {
                "active": True,
                "room_id": room.id,
                "ride_post_id": room.ride_post_id,
                "departure_time": room.departure_time.isoformat()
                if room.departure_time
                else None,
                "is_host": participant.role == ParticipantRole.OWNER,
            },
            status=status.HTTP_200_OK,
        )

    @action(detail=True, methods=["post"], url_path="depart")
    def depart(self, request, pk=None):
        """
        방장이 출발 버튼을 눌러 택시 출발을 확정합니다.
        """
        chat_room = self.get_object()
        owner_participant = get_object_or_404(
            ChatParticipant,
            chat_room=chat_room,
            user=request.user,
            left_at__isnull=True,
            role=ParticipantRole.OWNER,
        )

        try:
            depart_chat_room_service(chat_room, owner_participant)
        except ValidationError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_400_BAD_REQUEST)

        owner_name = owner_participant.nickname
        depart_message = (
            f"택시가 출발했습니다. ({owner_name})\n"
            "출발 이후에는 결제 확인까지 채팅방에서 퇴장할 수 없습니다."
        )
        publish_system_message(chat_room, depart_message)
        broadcast_chat_participants_updated(chat_room)
        from notifications.constants import DEPARTURE_CONFIRMED_TYPE
        from notifications.helpers import notify_chat_room_members

        notify_chat_room_members(
            chat_room,
            message=depart_message[:255],
            notification_type=DEPARTURE_CONFIRMED_TYPE,
            kind="departure",
            exclude_user_ids={request.user.id},
        )
        chat_room.refresh_from_db()
        return Response(
            ChatRoomSerializer(chat_room, context={"request": request}).data,
            status=status.HTTP_200_OK,
        )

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
        from notifications.constants import NOTIFICATION_TYPE_CHAT
        from notifications.helpers import notify_chat_room_members

        preview = content if len(content) <= 180 else f"{content[:177]}..."
        notify_chat_room_members(
            chat_room,
            message=f"{sender_participant.nickname}: {preview}"[:255],
            notification_type=NOTIFICATION_TYPE_CHAT,
            kind="chat_messages",
            exclude_user_ids={request.user.id},
        )
        data = MessageSerializer(message).data
        broadcast_chat_message_payload(chat_room.id, data)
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
        per_user = settlement.per_user_amount
        payer_name = payer_participant.nickname
        payer_account = (request.user.bank_account or "").strip()
        bank_name, account_number = parse_bank_account_storage(payer_account)
        if not account_number:
            account_number = payer_account or "정보없음"
        if not bank_name:
            bank_name = "정보없음"
        account_holder = payer_name

        payment_message = format_settlement_payment_message(
            payer_name=payer_name,
            per_user_amount=per_user,
            account_number=account_number,
            bank_name=bank_name,
            account_holder=account_holder,
        )
        publish_system_message(chat_room, payment_message)

        for cp in chat_room.participants.filter(left_at__isnull=True).exclude(
            user=request.user
        ):
            create_notification(
                user=cp.user,
                message=payment_message[:255],
                notification_type="chat",
                target_id=chat_room.id,
                kind="payment",
            )

        chat_room.refresh_from_db()
        broadcast_chat_participants_updated(chat_room)

        return Response(
            SettlementSerializer(settlement, context={"request": request}).data,
            status=status.HTTP_201_CREATED,
        )

    @action(
        detail=True,
        methods=["post"],
        url_path="settlement/upload-proof",
        parser_classes=[MultiPartParser, FormParser, JSONParser],
    )
    def upload_proof(self, request, pk=None):
        """
        동승자가 입금 캡처를 업로드합니다.
        """
        chat_room = self.get_object()
        serializer = UploadProofSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            share = upload_transfer_proof_service(
                chat_room=chat_room,
                user=request.user,
                image=serializer.validated_data["image"],
            )
        except ChatParticipant.DoesNotExist:
            return Response(
                {"detail": "채팅방 참여자만 업로드할 수 있습니다."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        except SettlementShare.DoesNotExist:
            return Response(
                {"detail": "정산 대상자만 입금 캡처를 업로드할 수 있습니다."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        confirm_request_message = format_deposit_confirm_request_notification(
            share.participant.nickname
        )
        publish_system_message(chat_room, confirm_request_message)

        settlement = chat_room.settlement
        if settlement and settlement.payer_id:
            create_notification(
                user=settlement.payer,
                message=confirm_request_message[:255],
                notification_type="payment",
                target_id=chat_room.id,
                kind="payment",
            )

        broadcast_chat_participants_updated(chat_room)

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
        publish_system_message(
            chat_room,
            f"{share.participant.nickname} 님의 입금이 확인되었습니다.",
        )
        chat_room.refresh_from_db()
        if chat_room.room_status == ChatRoomStatus.SETTLED:
            publish_system_message(
                chat_room,
                "모든 정산이 완료되었습니다. 채팅방이 종료됩니다.",
            )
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
        return Response({"detail": "강제 종료 및 데이터 삭제 완료"}, status=status.HTTP_200_OK)


class SettlementHistoryViewSet(viewsets.ReadOnlyModelViewSet):
    """
    채팅방 폭파 후 사용자가 조회할 수 있는 정산 히스토리 조회용 ViewSet입니다.
    """

    serializer_class = SettlementHistorySerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        return self.request.user.settlement_histories.all().order_by("-created_at", "-id")
