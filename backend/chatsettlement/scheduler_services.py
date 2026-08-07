# chatsettlement/scheduler_services.py
# Celery Beat 및 관리 커맨드에서 호출하는 출발 알림·채팅방 자동 폭파 스케줄러 비즈니스 로직입니다.

import logging
from datetime import timedelta

from django.db import transaction
from django.utils import timezone

from notifications.constants import (
    DEPARTURE_REMINDER_MESSAGE,
    DEPARTURE_REMINDER_TYPE,
)
from notifications.services import create_notification
from posts.models import Participant, Post

from .models import ChatRoom
from .services import auto_close_settlement_service

logger = logging.getLogger(__name__)


def _collect_post_recipient_users(post: Post) -> list:
    user_ids = set()
    recipients = []
    if post.author_id:
        user_ids.add(post.author_id)
        recipients.append(post.author)
    for participant in Participant.objects.filter(post=post).select_related("user"):
        if participant.user_id not in user_ids:
            user_ids.add(participant.user_id)
            recipients.append(participant.user)
    return recipients


@transaction.atomic
def send_departure_reminder_for_post(post: Post) -> int:
    if post.departure_reminder_sent:
        return 0
    if not post.chatroom_id:
        return 0

    chat_room_id = post.chatroom_id
    sent_count = 0
    for user in _collect_post_recipient_users(post):
        if create_notification(
            user=user,
            message=DEPARTURE_REMINDER_MESSAGE,
            notification_type=DEPARTURE_REMINDER_TYPE,
            target_id=chat_room_id,
            kind="departure",
        ):
            sent_count += 1

    post.departure_reminder_sent = True
    post.save(update_fields=["departure_reminder_sent"])
    logger.info(
        "Departure reminder sent for post_id=%s chat_room_id=%s count=%s",
        post.id,
        chat_room_id,
        sent_count,
    )
    return sent_count


def process_departure_reminders() -> dict:
    now = timezone.now()
    window_start = now + timedelta(minutes=5)
    window_end = now + timedelta(minutes=6)

    posts = (
        Post.objects.filter(
            departure_reminder_sent=False,
            chatroom_id__isnull=False,
            boarding_time__gte=window_start,
            boarding_time__lt=window_end,
        )
        .select_related("author", "chatroom")
        .order_by("id")
    )

    processed = 0
    notifications_sent = 0
    for post in posts:
        notifications_sent += send_departure_reminder_for_post(post)
        processed += 1

    return {
        "processed_posts": processed,
        "notifications_sent": notifications_sent,
    }


def process_expired_chat_rooms() -> dict:
    now = timezone.now()
    cutoff = now - timedelta(hours=2)

    posts = (
        Post.objects.filter(
            chatroom_id__isnull=False,
            boarding_time__lte=cutoff,
        )
        .select_related("chatroom", "author")
        .order_by("boarding_time", "id")
    )

    destroyed = 0
    for post in posts:
        chat_room = post.chatroom
        if chat_room is None:
            continue
        try:
            auto_close_settlement_service(chat_room)
            destroyed += 1
        except Exception as exc:
            logger.exception(
                "Failed to destroy expired chat room post_id=%s chat_room_id=%s: %s",
                post.id,
                chat_room.id,
                exc,
            )

    linked_chatroom_ids = Post.objects.filter(
        chatroom_id__isnull=False
    ).values_list("chatroom_id", flat=True)
    orphan_rooms = ChatRoom.objects.filter(
        departure_time__lte=cutoff,
    ).exclude(id__in=linked_chatroom_ids)

    for chat_room in orphan_rooms:
        try:
            auto_close_settlement_service(chat_room)
            destroyed += 1
        except Exception as exc:
            logger.exception(
                "Failed to destroy orphan chat room chat_room_id=%s: %s",
                chat_room.id,
                exc,
            )

    return {
        "destroyed_rooms": destroyed,
    }


def process_settlement_start_reminders() -> dict:
    """출발 후 20분 경과했는데 정산이 시작되지 않았으면 방장에게 알림."""
    from chatsettlement.models import ChatRoomStatus, ParticipantRole
    from notifications.constants import NOTIFICATION_TYPE_PAYMENT
    from notifications.helpers import was_recently_notified
    from notifications.services import create_notification

    now = timezone.now()
    cutoff = now - timedelta(minutes=20)

    rooms = ChatRoom.objects.filter(
        departed_at__isnull=False,
        departed_at__lte=cutoff,
        room_status=ChatRoomStatus.BEFORE_DEPARTURE,
        deleted_at__isnull=True,
    )

    sent = 0
    for room in rooms:
        owner = (
            room.participants.filter(
                left_at__isnull=True,
                role=ParticipantRole.OWNER,
            )
            .select_related("user")
            .first()
        )
        if owner is None:
            continue
        if was_recently_notified(
            user_id=owner.user_id,
            notification_type=NOTIFICATION_TYPE_PAYMENT,
            target_id=room.id,
            within_minutes=120,
        ):
            continue
        if create_notification(
            user=owner.user,
            message="출발 후 정산이 아직 시작되지 않았습니다. 정산을 시작해 주세요.",
            notification_type=NOTIFICATION_TYPE_PAYMENT,
            target_id=room.id,
            kind="payment",
        ):
            sent += 1

    return {"rooms_checked": rooms.count(), "notifications_sent": sent}


def process_deposit_reminders() -> dict:
    """정산 시작 후 30분 경과했는데 입금 증빙이 없는 참가자에게 알림."""
    from chatsettlement.models import (
        ChatRoomStatus,
        SettlementShare,
        TransferStatus,
    )
    from notifications.constants import NOTIFICATION_TYPE_PAYMENT
    from notifications.helpers import was_recently_notified
    from notifications.services import create_notification

    now = timezone.now()
    cutoff = now - timedelta(minutes=30)

    shares = (
        SettlementShare.objects.filter(
            transfer_status=TransferStatus.TRANSFER_REQUESTED,
            settlement__chat_room__room_status=ChatRoomStatus.SETTLEMENT_IN_PROGRESS,
            settlement__started_at__lte=cutoff,
        )
        .select_related("participant__user", "settlement__chat_room")
    )

    sent = 0
    for share in shares:
        user = share.participant.user
        room = share.settlement.chat_room
        if was_recently_notified(
            user_id=user.id,
            notification_type=NOTIFICATION_TYPE_PAYMENT,
            target_id=room.id,
            within_minutes=120,
        ):
            continue
        if create_notification(
            user=user,
            message="정산 입금 증빙을 아직 올리지 않았습니다. 캡처 업로드를 완료해 주세요.",
            notification_type=NOTIFICATION_TYPE_PAYMENT,
            target_id=room.id,
            kind="payment",
        ):
            sent += 1

    return {"shares_checked": shares.count(), "notifications_sent": sent}
