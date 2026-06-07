# chatsettlement/scheduler_services.py
# Celery Beat 및 관리 커맨드에서 호출하는 출발 알림·채팅방 자동 폭파 스케줄러 비즈니스 로직입니다.

import logging
from datetime import timedelta

from django.db import transaction
from django.utils import timezone

from notifications.models import Notification
from posts.models import Participant, Post
from users.models import UserNotificationSettings

from .models import ChatRoom
from .services import auto_close_settlement_service

logger = logging.getLogger(__name__)

DEPARTURE_REMINDER_MESSAGE = "5분 후 출발합니다."
DEPARTURE_REMINDER_TYPE = "departure_reminder"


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
        settings_obj, _ = UserNotificationSettings.objects.get_or_create(user=user)
        if not settings_obj.allow_departure:
            continue
        Notification.objects.create(
            user=user,
            message=DEPARTURE_REMINDER_MESSAGE,
            notification_type=DEPARTURE_REMINDER_TYPE,
            target_id=chat_room_id,
        )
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
