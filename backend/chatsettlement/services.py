# chatsettlement/services.py
# 비즈니스 로직(정산 시작, 캡처 업로드, 확인, 강제 종료 등)을 담당하는 서비스 함수들을 정의하는 파일입니다.
# 뷰에서는 이 서비스 함수들을 호출하여 실제 동작을 수행합니다.

from datetime import timedelta  # 시간 계산을 위한 모듈
import logging
from typing import Optional

import requests
from django.conf import settings  # 소켓 서버 URL
from django.db import transaction  # 트랜잭션 관리 모듈
from django.utils import timezone  # 타임존이 포함된 현재 시각 처리 모듈
from django.core.exceptions import ValidationError
from rest_framework.exceptions import ValidationError as ApiValidationError

from .models import (
    ChatRoom,
    ChatParticipant,
    Message,
    Settlement,
    SettlementShare,
    SettlementHistory,
    ChatRoomStatus,
    ParticipantSettlementStatus,
    SettlementStatus,
    TransferStatus,
)

logger = logging.getLogger(__name__)


# 정산 시작 시 한 사람당 금액을 계산하는 헬퍼 함수입니다.
def calculate_per_user_amount(total_amount: int, participant_count: int) -> int:
    """
    총액과 인원수로 1인당 금액을 계산하는 함수입니다.
    현재는 단순히 내림 나눗셈을 사용합니다.
    """
    # total_amount는 전체 택시비 총액을 나타내는 정수입니다.
    # participant_count는 정산 대상 인원수를 나타내는 정수입니다.
    if participant_count <= 0:
        raise ValidationError("정산 대상 인원이 1명 이상이어야 합니다.")
    return total_amount // participant_count


@transaction.atomic
def start_settlement_service(
    chat_room: ChatRoom,
    payer_participant: ChatParticipant,
    total_amount: int,
    participant_ids: list[int],
) -> Settlement:
    """
    결제자가 정산을 시작할 때 호출되는 서비스 함수입니다.
    채팅방 상태를 정산 진행 중으로 변경하고, Settlement와 SettlementShare를 생성합니다.
    """
    # now는 현재 시각을 나타내는 변수입니다.
    now = timezone.now()

    if chat_room.room_status not in [
        ChatRoomStatus.BEFORE_DEPARTURE,
        ChatRoomStatus.SETTLEMENT_IN_PROGRESS,
    ]:
        raise ValidationError("이 채팅방에서는 정산을 시작할 수 없습니다.")

    # 선택된 참여자 목록을 조회하는 쿼리셋입니다.
    selected_participants = ChatParticipant.objects.filter(
        chat_room=chat_room,
        id__in=participant_ids,
    ).select_for_update()

    # participant_count는 실제 선택된 참여자 수를 나타내는 정수입니다.
    participant_count = selected_participants.count()
    if participant_count == 0:
        raise ValidationError("정산 대상 참여자가 1명 이상이어야 합니다.")

    # per_user_amount는 1인당 정산 금액을 나타내는 정수입니다.
    per_user_amount = calculate_per_user_amount(total_amount, participant_count)

    # settlement_deadline은 출발 시간 기준 2시간 후를 나타내는 날짜/시간입니다.
    settlement_deadline = chat_room.departure_time + timedelta(hours=2)

    # settlement는 새로 생성되거나 업데이트될 정산 객체입니다.
    settlement, created = Settlement.objects.get_or_create(
        chat_room=chat_room,
        defaults={
            "payer": payer_participant.user,
            "total_amount": total_amount,
            "per_user_amount": per_user_amount,
            "settlement_status": SettlementStatus.IN_PROGRESS,
            "deadline_at": settlement_deadline,
        },
    )

    if not created:
        # 이미 정산이 있는 경우, 값을 덮어쓰고 상태를 진행 중으로 변경합니다.
        settlement.payer = payer_participant.user
        settlement.total_amount = total_amount
        settlement.per_user_amount = per_user_amount
        settlement.settlement_status = SettlementStatus.IN_PROGRESS
        settlement.deadline_at = settlement_deadline
        settlement.save()

        # 기존 shares를 정리하는 로직은 필요에 따라 구현할 수 있습니다.
        settlement.shares.all().delete()

    # 선택된 참여자 각각에 대해 정산 항목을 생성합니다.
    for participant in selected_participants:
        SettlementShare.objects.create(
            settlement=settlement,
            participant=participant,
            user=participant.user,
            amount=per_user_amount,
            transfer_status=TransferStatus.TRANSFER_REQUESTED,
        )
        # 참여자의 정산 상태를 수정합니다.
        participant.settlement_status = ParticipantSettlementStatus.WAITING_FOR_TRANSFER
        participant.can_leave = False
        participant.save()

    # 채팅방을 정산 진행 중 상태로 변경합니다.
    chat_room.room_status = ChatRoomStatus.SETTLEMENT_IN_PROGRESS
    chat_room.save()

    return settlement


@transaction.atomic
def upload_transfer_proof_service(
    chat_room: ChatRoom,
    user,
    image,
) -> SettlementShare:
    """
    동승자가 입금 캡처를 업로드할 때 호출되는 서비스 함수입니다.
    해당 사용자의 SettlementShare에 이미지를 저장하고 상태를 갱신합니다.
    """
    # participant는 현재 채팅방에서의 참여자 정보를 나타내는 객체입니다.
    participant = ChatParticipant.objects.select_for_update().get(
        chat_room=chat_room,
        user=user,
    )

    # settlement는 채팅방에 연결된 정산 정보를 나타내는 객체입니다.
    settlement = chat_room.settlement

    # share는 참여자에 해당하는 정산 항목을 나타내는 객체입니다.
    share = SettlementShare.objects.select_for_update().get(
        settlement=settlement,
        participant=participant,
    )

    # 입금 캡처 이미지를 저장하고 상태를 변경합니다.
    share.transfer_proof_image = image
    share.transfer_status = TransferStatus.TRANSFER_PROOF_UPLOADED
    share.proof_uploaded_at = timezone.now()
    share.save()

    # 참여자 정산 상태도 업데이트합니다.
    participant.settlement_status = (
        ParticipantSettlementStatus.TRANSFER_DONE_PENDING_CONFIRM
    )
    participant.save()

    return share


@transaction.atomic
def confirm_share_service(
    chat_room: ChatRoom,
    payer_user,
    share_id: int,
) -> SettlementShare:
    """
    결제자가 특정 참여자의 입금을 확인할 때 호출되는 서비스 함수입니다.
    해당 SettlementShare 상태를 CONFIRMED로 변경하고, 필요한 경우 채팅방/정산을 완료로 마무리합니다.
    """
    # settlement는 채팅방에 연결된 정산 정보를 나타내는 객체입니다.
    settlement = chat_room.settlement

    if settlement.payer_id != payer_user.id:
        raise ValidationError("정산을 시작한 사용자만 확인할 수 있습니다.")

    # share는 확인 대상 정산 항목을 나타내는 객체입니다.
    try:
        share = SettlementShare.objects.select_for_update().get(
            id=share_id,
            settlement=settlement,
        )
    except SettlementShare.DoesNotExist:
        raise ApiValidationError(
            "해당 정산 항목을 찾을 수 없습니다. 채팅방을 나갔다가 다시 들어온 뒤 시도해주세요."
        )

    # 해당 항목의 상태를 확정으로 변경합니다.
    share.transfer_status = TransferStatus.CONFIRMED_BY_PAYER
    share.confirmed_at = timezone.now()
    share.save()

    # 참여자 객체를 가져와서 정산 상태와 퇴장 가능 여부를 변경합니다.
    participant = share.participant
    participant.settlement_status = ParticipantSettlementStatus.CONFIRMED
    participant.can_leave = True
    participant.save()

    # 모든 shares가 CONFIRMED 상태인지 확인합니다.
    # remaining_unconfirmed_count는 아직 확인되지 않은 항목 수를 나타내는 정수입니다.
    remaining_unconfirmed_count = settlement.shares.exclude(
        transfer_status=TransferStatus.CONFIRMED_BY_PAYER
    ).count()

    if remaining_unconfirmed_count == 0:
        # 모든 정산이 완료된 경우, 정산과 채팅방을 완료 상태로 변경합니다.
        settlement.settlement_status = SettlementStatus.COMPLETED
        settlement.completed_at = timezone.now()
        settlement.save()

        # 채팅방 상태를 정산 완료로 변경하고 삭제 시각을 기록합니다.
        chat_room.room_status = ChatRoomStatus.SETTLED
        chat_room.deleted_at = timezone.now()
        chat_room.save()

        # 정산 히스토리를 생성합니다.
        create_settlement_histories_for_room(chat_room, settlement)

    return share


def create_settlement_histories_for_room(
    chat_room: ChatRoom,
    settlement: Settlement,
) -> None:
    """
    채팅방이 폭파된 후 각 사용자별로 조회 가능한 정산 히스토리를 생성하는 함수입니다.
    """
    # all_participants는 채팅방에 참여했던 전체 참여자 목록을 나타내는 쿼리셋입니다.
    all_participants = chat_room.participants.all()
    # payer_nickname은 결제자의 닉네임 문자열입니다.
    payer_nickname = (
        all_participants.filter(user=settlement.payer).first().nickname
        if all_participants.filter(user=settlement.payer).exists()
        else "결제자"
    )

    for participant in all_participants:
        # share_qs는 해당 참여자에 대한 정산 항목 쿼리셋입니다.
        share_qs = settlement.shares.filter(participant=participant)
        # is_confirmed는 참여자의 최종 정산 확인 여부를 나타내는 불리언입니다.
        is_confirmed = share_qs.filter(
            transfer_status=TransferStatus.CONFIRMED_BY_PAYER
        ).exists()

        SettlementHistory.objects.create(
            user=participant.user,
            chat_room_id_snapshot=chat_room.id,
            ride_post_id_snapshot=chat_room.ride_post_id,
            payer_nickname=payer_nickname,
            total_amount=settlement.total_amount,
            per_user_amount=settlement.per_user_amount,
            is_confirmed=is_confirmed,
        )


@transaction.atomic
def auto_close_settlement_service(chat_room: ChatRoom) -> None:
    """
    출발 시간 이후 2시간이 경과했을 때 정산을 강제 종료하는 서비스 함수입니다.
    Celery나 cron에서 주기적으로 호출할 수 있습니다.
    """
    # settlement는 채팅방에 연결된 정산 정보를 나타내는 객체입니다.
    settlement = getattr(chat_room, "settlement", None)
    if settlement is None:
        # 정산이 생성되지 않은 방은 강제 종료 처리만 합니다.
        chat_room.room_status = ChatRoomStatus.FORCE_CLOSED
        chat_room.deleted_at = timezone.now()
        chat_room.save()
        return

    # 이미 완료된 정산은 건너뜁니다.
    if settlement.settlement_status == SettlementStatus.COMPLETED:
        return

    # 아직 완료되지 않은 shares를 가져옵니다.
    # pending_shares는 미확인 또는 미입금 상태의 정산 항목 목록입니다.
    pending_shares = settlement.shares.exclude(
        transfer_status=TransferStatus.CONFIRMED_BY_PAYER
    )

    # 각 항목에 강제 종료 상태를 기록합니다.
    for share in pending_shares:
        share.transfer_status = TransferStatus.NO_TRANSFER_FORCE_CLOSED
        share.save()

        participant = share.participant
        participant.settlement_status = (
            ParticipantSettlementStatus.UNPAID_FORCE_CLOSED
        )
        participant.can_leave = True
        participant.save()

    # 정산과 채팅방을 강제 종료 상태로 변경합니다.
    settlement.settlement_status = SettlementStatus.FORCE_CLOSED
    settlement.force_closed_at = timezone.now()
    settlement.save()

    chat_room.room_status = ChatRoomStatus.FORCE_CLOSED
    chat_room.deleted_at = timezone.now()
    chat_room.save()

    # 강제 종료된 상태로도 히스토리를 생성합니다.
    create_settlement_histories_for_room(chat_room, settlement)


def broadcast_chat_message_payload(chat_room_id: int, message_payload: dict) -> None:
    """
    Node 소켓 서버(/events)로 chat.message 이벤트를 전송합니다.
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


def create_system_message(chat_room: ChatRoom, content: str) -> Optional[Message]:
    """
    시스템 안내 메시지를 DB에만 기록합니다 (브로드캐스트 없음).
    """
    sender_participant = chat_room.participants.order_by("joined_at", "id").first()
    if sender_participant is None:
        return None
    return Message.objects.create(
        chat_room=chat_room,
        sender_participant=sender_participant,
        sender_name="SYSTEM",
        content=content,
        is_system_message=True,
    )


def publish_system_message(chat_room: ChatRoom, content: str) -> Optional[Message]:
    """
    시스템 메시지를 저장하고 소켓으로 브로드캐스트합니다.
    """
    from .serializers import MessageSerializer

    msg = create_system_message(chat_room, content)
    if msg is None:
        return None
    broadcast_chat_message_payload(chat_room.id, MessageSerializer(msg).data)
    return msg
