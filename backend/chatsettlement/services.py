# chatsettlement/services.py
# 비즈니스 로직(정산 시작, 캡처 업로드, 확인, 강제 종료 등)을 담당하는 서비스 함수들을 정의하는 파일입니다.
# 뷰에서는 이 서비스 함수들을 호출하여 실제 동작을 수행합니다.

from datetime import timedelta  # 시간 계산을 위한 모듈
import logging
import math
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
    ParticipantRole,
    ParticipantSettlementStatus,
    SettlementStatus,
    TransferStatus,
)

logger = logging.getLogger(__name__)

FORCE_KICK_COOLDOWN = timedelta(minutes=3)


def get_user_student_id(user) -> str:
    return str(
        getattr(user, "nickname", "") or getattr(user, "email", "") or "사용자"
    )


def resolve_chat_room_max_members(chat_room: ChatRoom) -> int:
    from posts.models import Post

    if chat_room.ride_post_id:
        try:
            post = Post.objects.get(id=chat_room.ride_post_id)
            return post.max_members
        except Post.DoesNotExist:
            pass
    return 4


def count_active_chat_participants(chat_room: ChatRoom) -> int:
    return chat_room.participants.filter(left_at__isnull=True).count()


def get_force_kick_cooldown_remaining_seconds(
    chat_room: ChatRoom,
    user,
) -> Optional[int]:
    latest_kicked_at = (
        ChatParticipant.objects.filter(
            chat_room=chat_room,
            user=user,
            was_force_kicked=True,
            left_at__isnull=False,
        )
        .order_by("-left_at")
        .values_list("left_at", flat=True)
        .first()
    )
    if latest_kicked_at is None:
        return None

    cooldown_ends_at = latest_kicked_at + FORCE_KICK_COOLDOWN
    remaining = (cooldown_ends_at - timezone.now()).total_seconds()
    if remaining <= 0:
        return None
    return math.ceil(remaining)


def format_force_kick_cooldown_message(remaining_seconds: int) -> str:
    minutes = remaining_seconds // 60
    seconds = remaining_seconds % 60
    if minutes > 0:
        return (
            "강제 퇴장된 후 3분간 재입장할 수 없습니다. "
            f"약 {minutes}분 {seconds}초 후 다시 시도해 주세요."
        )
    return (
        "강제 퇴장된 후 3분간 재입장할 수 없습니다. "
        f"약 {seconds}초 후 다시 시도해 주세요."
    )


def validate_force_kick_cooldown(chat_room: ChatRoom, user) -> None:
    remaining = get_force_kick_cooldown_remaining_seconds(chat_room, user)
    if remaining is not None:
        raise ValidationError(format_force_kick_cooldown_message(remaining))


def format_chat_join_message(student_id: str, current: int, max_members: int) -> str:
    return (
        f"[{student_id}]님이 채팅방에 입장하셨습니다. "
        f"( {current} / {max_members} )"
    )


def format_chat_leave_message(student_id: str, current: int, max_members: int) -> str:
    return (
        f"[{student_id}]님이 채팅방에 퇴장하셨습니다. "
        f"( {current} / {max_members} )"
    )


def parse_bank_account_storage(stored: str) -> tuple[str, str]:
    text = (stored or "").strip()
    if not text:
        return "", ""
    last_space = text.rfind(" ")
    if last_space <= 0:
        return "", text
    bank_name = text[:last_space].strip()
    account_number = text[last_space + 1 :].strip()
    if account_number.isdigit():
        return bank_name, account_number
    return "", text


def format_settlement_payment_message(
    payer_name: str,
    per_user_amount: int,
    account_number: str,
    bank_name: str,
    account_holder: str,
) -> str:
    return (
        f"{payer_name}님에게 {per_user_amount}원을 입금해 주세요!\n"
        f"계좌번호: {account_number} {bank_name} (예금주 : {account_holder})"
    )


def format_deposit_confirm_request_notification(participant_nickname: str) -> str:
    return (
        f"[{participant_nickname}]님이 결제 확인을 요청했어요! "
        "입금 확인 후 결제 완료를 체크해 주세요."
    )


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


def _payee_shares_queryset(settlement: Settlement):
    """결제자(방장) 본인 항목은 정산 대상에서 제외합니다."""
    return settlement.shares.exclude(participant__user=settlement.payer)


@transaction.atomic
def finalize_settlement_if_all_payees_confirmed(chat_room: ChatRoom) -> bool:
    """
    동승자 정산 항목이 모두 확인됐으면 정산·채팅방을 SETTLED로 마무리합니다.
    """
    settlement = Settlement.objects.filter(chat_room=chat_room).first()
    if settlement is None:
        return False

    if settlement.settlement_status == SettlementStatus.COMPLETED:
        if chat_room.room_status != ChatRoomStatus.SETTLED:
            now = timezone.now()
            chat_room.room_status = ChatRoomStatus.SETTLED
            chat_room.deleted_at = now
            chat_room.save(update_fields=["room_status", "deleted_at"])
        return True

    pending_payee_shares = _payee_shares_queryset(settlement).exclude(
        transfer_status=TransferStatus.CONFIRMED_BY_PAYER
    )
    if pending_payee_shares.exists():
        return False

    now = timezone.now()
    settlement.settlement_status = SettlementStatus.COMPLETED
    settlement.completed_at = now
    settlement.save(update_fields=["settlement_status", "completed_at"])

    chat_room.room_status = ChatRoomStatus.SETTLED
    chat_room.deleted_at = now
    chat_room.save(update_fields=["room_status", "deleted_at"])

    create_settlement_histories_for_room(chat_room, settlement)

    from notifications.constants import NOTIFICATION_TYPE_SETTLEMENT_COMPLETE
    from notifications.helpers import notify_chat_room_members

    notify_chat_room_members(
        chat_room,
        message="정산이 완료되었습니다.",
        notification_type=NOTIFICATION_TYPE_SETTLEMENT_COMPLETE,
        kind="payment",
    )
    return True


def is_chat_settlement_ready_for_post_delete(chat_room: ChatRoom) -> bool:
    """
    탑승 시간이 지난 공고 삭제 허용 여부를 판단합니다.
    """
    if chat_room.room_status in [ChatRoomStatus.SETTLED, ChatRoomStatus.FORCE_CLOSED]:
        return True
    return finalize_settlement_if_all_payees_confirmed(chat_room)


@transaction.atomic
def depart_chat_room_service(
    chat_room: ChatRoom,
    owner_participant: ChatParticipant,
) -> ChatRoom:
    """
    방장이 출발 버튼을 눌렀을 때 호출됩니다.
    출발 시각을 기록하고, 활성 참가자의 퇴장을 제한합니다.
    """
    if owner_participant.role != ParticipantRole.OWNER:
        raise ValidationError("방장만 출발할 수 있습니다.")
    if chat_room.departed_at is not None:
        raise ValidationError("이미 출발했습니다.")
    if chat_room.room_status in [
        ChatRoomStatus.SETTLED,
        ChatRoomStatus.FORCE_CLOSED,
    ]:
        raise ValidationError("종료된 채팅방입니다.")

    active_count = chat_room.participants.filter(left_at__isnull=True).count()
    if active_count <= 1:
        raise ValidationError("동승자가 없으면 출발할 수 없습니다.")

    now = timezone.now()
    chat_room.departed_at = now
    chat_room.save(update_fields=["departed_at", "updated_at"])

    chat_room.participants.filter(left_at__isnull=True).update(can_leave=False)
    return chat_room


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

    # participant_count는 정산 금액을 나눌 전체 인원 수입니다.
    participant_count = selected_participants.count()
    if participant_count == 0:
        raise ValidationError("정산 대상 참여자가 1명 이상이어야 합니다.")

    # 결제자(방장)는 입금 대상이 아니므로 share를 만들지 않습니다.
    payee_participants = selected_participants.exclude(user=payer_participant.user)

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

    # 동승자(결제자 제외) 각각에 대해 정산 항목을 생성합니다.
    for participant in payee_participants:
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

    if payee_participants.exists():
        chat_room.room_status = ChatRoomStatus.SETTLEMENT_IN_PROGRESS
        chat_room.save(update_fields=["room_status"])
    else:
        settlement.settlement_status = SettlementStatus.COMPLETED
        settlement.completed_at = now
        settlement.save(update_fields=["settlement_status", "completed_at"])
        chat_room.room_status = ChatRoomStatus.SETTLED
        chat_room.deleted_at = now
        chat_room.save(update_fields=["room_status", "deleted_at"])
        create_settlement_histories_for_room(chat_room, settlement)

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
    participant = (
        ChatParticipant.objects.select_for_update()
        .filter(chat_room=chat_room, user=user, left_at__isnull=True)
        .first()
    )
    if participant is None:
        raise ChatParticipant.DoesNotExist()

    # settlement는 채팅방에 연결된 정산 정보를 나타내는 객체입니다.
    settlement = getattr(chat_room, "settlement", None)
    if settlement is None:
        raise SettlementShare.DoesNotExist()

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
            "해당 정산 항목을 찾을 수 없습니다. 채팅방을 나갔다가 다시 들어온 뒤 시도해 주세요."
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

    finalized = finalize_settlement_if_all_payees_confirmed(chat_room)

    if not finalized:
        from notifications.constants import NOTIFICATION_TYPE_DEPOSIT_CONFIRMED
        from notifications.services import create_notification

        payee_user = participant.user
        amount = settlement.per_user_amount
        create_notification(
            user=payee_user,
            message=f"호스트가 입금을 확인했습니다. ({amount:,}원)",
            notification_type=NOTIFICATION_TYPE_DEPOSIT_CONFIRMED,
            target_id=chat_room.id,
            kind="payment",
        )

    return share


def sync_posts_settlement_from_chat(
    chat_room: ChatRoom,
    settlement: Settlement,
) -> None:
    """
    채팅 정산 완료 시 posts 앱의 Settlement/SettlementParticipant에 동기화합니다.
    GET /api/posts/my-settlements/ 정산 내역 화면에서 조회할 수 있도록 합니다.
    """
    from posts.models import Post, Settlement as PostSettlement
    from posts.models import SettlementParticipant as PostSettlementParticipant

    post_id = chat_room.ride_post_id
    if not post_id:
        return

    try:
        post = Post.objects.get(id=post_id)
    except Post.DoesNotExist:
        return

    is_completed = settlement.settlement_status in (
        SettlementStatus.COMPLETED,
        SettlementStatus.FORCE_CLOSED,
    )
    post_settlement, _ = PostSettlement.objects.update_or_create(
        post=post,
        defaults={
            "total_amount": settlement.total_amount,
            "amount_per_person": settlement.per_user_amount,
            "is_completed": is_completed,
        },
    )

    for participant in chat_room.participants.all():
        share = settlement.shares.filter(participant=participant).first()
        if participant.user_id == settlement.payer_id:
            has_paid = True
        elif share is not None:
            has_paid = share.transfer_status == TransferStatus.CONFIRMED_BY_PAYER
        else:
            has_paid = False

        PostSettlementParticipant.objects.update_or_create(
            settlement=post_settlement,
            user=participant.user,
            defaults={"has_paid": has_paid},
        )

    if is_completed and post.status != "CLOSED":
        post.status = "CLOSED"
        post.save(update_fields=["status"])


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

    departure_snapshot = ""
    destination_snapshot = ""
    if chat_room.ride_post_id:
        from posts.models import Post

        try:
            ride_post = Post.objects.get(id=chat_room.ride_post_id)
            departure_snapshot = ride_post.departure or ""
            destination_snapshot = ride_post.destination or ""
        except Post.DoesNotExist:
            pass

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
            departure_snapshot=departure_snapshot,
            destination_snapshot=destination_snapshot,
            total_amount=settlement.total_amount,
            per_user_amount=settlement.per_user_amount,
            is_confirmed=is_confirmed,
        )

    sync_posts_settlement_from_chat(chat_room, settlement)


def broadcast_room_event(event_name: str, payload: dict) -> None:
    try:
        url = f"{settings.SOCKET_SERVER_URL.rstrip('/')}/events"
        requests.post(
            url,
            json={"event": event_name, "payload": payload},
            timeout=2,
        )
    except Exception as exc:
        logger.warning("Socket event broadcast failed (%s): %s", event_name, exc)


@transaction.atomic
def auto_close_settlement_service(chat_room: ChatRoom) -> None:
    """
    출발(boarding_time) 기준 2시간 경과 시 채팅방·공고·채팅 로그를 DB에서 완전 삭제합니다.
    정산 히스토리를 남기지 않으며 Celery 스케줄러 또는 force-close API에서 호출합니다.
    """
    from posts.models import Post

    chat_room = ChatRoom.objects.select_for_update().filter(pk=chat_room.pk).first()
    if chat_room is None:
        return

    post = Post.objects.filter(chatroom_id=chat_room.id).first()
    if post is None and chat_room.ride_post_id:
        post = Post.objects.filter(id=chat_room.ride_post_id).first()

    post_id = post.id if post is not None else None
    chatroom_id = chat_room.id
    author_id = post.author_id if post is not None else chat_room.created_by_id
    ride_post_id = post_id if post_id is not None else chat_room.ride_post_id

    from notifications.constants import NOTIFICATION_TYPE_ROOM_CLOSED
    from notifications.helpers import notify_chat_room_members

    notify_chat_room_members(
        chat_room,
        message="출발 후 2시간이 지나 채팅방이 자동 종료되었습니다.",
        notification_type=NOTIFICATION_TYPE_ROOM_CLOSED,
        kind="joins_leaves",
    )

    SettlementHistory.objects.filter(chat_room_id_snapshot=chatroom_id).delete()
    if ride_post_id:
        SettlementHistory.objects.filter(
            ride_post_id_snapshot=ride_post_id
        ).delete()

    broadcast_room_event(
        "room.deleted",
        {
            "post_id": post_id,
            "chatroom_id": chatroom_id,
            "chat_room_id": chatroom_id,
            "author_id": author_id,
            "reason": "scheduler_expired",
        },
    )

    if post is not None:
        post.delete()

    ChatRoom.objects.filter(pk=chatroom_id).delete()

    logger.info(
        "Destroyed expired chat room chat_room_id=%s post_id=%s",
        chatroom_id,
        post_id,
    )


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


def build_chat_participants_updated_payload(chat_room: ChatRoom) -> dict:
    """
    채팅방 참가자 목록 갱신용 소켓 payload를 생성합니다.
    """
    from .serializers import ChatParticipantSerializer, SettlementSerializer

    participants = chat_room.participants.filter(left_at__isnull=True).order_by(
        "joined_at", "id"
    )
    payload: dict = {
        "chat_room_id": chat_room.id,
        "departed_at": (
            chat_room.departed_at.isoformat() if chat_room.departed_at else None
        ),
        "room_status": chat_room.room_status,
        "participants": ChatParticipantSerializer(participants, many=True).data,
    }
    settlement = Settlement.objects.filter(chat_room=chat_room).first()
    if settlement is not None:
        payload["settlement"] = SettlementSerializer(settlement).data
    return payload


@transaction.atomic
def kick_participant_service(
    chat_room: ChatRoom,
    owner_participant: ChatParticipant,
    target_participant_id: int,
) -> ChatParticipant:
    """
    방장이 다른 참여자를 채팅방에서 강제 퇴장시킵니다. (출발 전만 가능)
    """
    if owner_participant.role != ParticipantRole.OWNER:
        raise ValidationError("방장만 참여자를 퇴장시킬 수 있습니다.")
    if chat_room.departed_at is not None:
        raise ValidationError("출발 후에는 참여자를 퇴장시킬 수 없습니다.")
    if chat_room.room_status != ChatRoomStatus.BEFORE_DEPARTURE:
        raise ValidationError("현재는 참여자를 퇴장시킬 수 없습니다.")

    target = (
        ChatParticipant.objects.filter(
            id=target_participant_id,
            chat_room=chat_room,
            left_at__isnull=True,
        )
        .select_related("user")
        .first()
    )
    if target is None:
        raise ValidationError("퇴장 대상 참여자를 찾을 수 없습니다.")
    if target.role == ParticipantRole.OWNER:
        raise ValidationError("방장은 퇴장시킬 수 없습니다.")
    if target.user_id == owner_participant.user_id:
        raise ValidationError("본인은 퇴장시킬 수 없습니다.")

    target.left_at = timezone.now()
    target.was_force_kicked = True
    target.save(update_fields=["left_at", "was_force_kicked"])

    if chat_room.ride_post_id:
        from posts.models import Participant, Post

        try:
            post = Post.objects.get(id=chat_room.ride_post_id)
            Participant.objects.filter(post=post, user=target.user).delete()
            post.current_members = post.participants.count()
            if post.current_members < post.max_members:
                post.status = "OPEN"
            post.save(update_fields=["current_members", "status"])
        except Post.DoesNotExist:
            pass

    return target


def broadcast_chat_participants_updated(chat_room: ChatRoom) -> None:
    """
    Node 소켓 서버(/events)로 chat.participants.updated 이벤트를 전송합니다.
    """
    try:
        url = f"{settings.SOCKET_SERVER_URL.rstrip('/')}/events"
        requests.post(
            url,
            json={
                "event": "chat.participants.updated",
                "payload": build_chat_participants_updated_payload(chat_room),
            },
            timeout=2,
        )
    except Exception as exc:
        logger.warning("Socket chat.participants.updated broadcast failed: %s", exc)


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
