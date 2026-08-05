"""알림 수신자 수집·일괄 발송 헬퍼."""

from __future__ import annotations

from datetime import timedelta
from typing import Iterable

from django.contrib.auth import get_user_model
from django.utils import timezone

from chatsettlement.models import ChatParticipant, ChatRoom

from .models import Notification
from .services import create_notification

User = get_user_model()


def collect_active_chat_room_user_ids(
    chat_room: ChatRoom,
    *,
    exclude_user_ids: Iterable[int] | None = None,
) -> list:
    excluded = set(exclude_user_ids or [])
    seen: set[int] = set()
    recipients = []
    for participant in chat_room.participants.filter(left_at__isnull=True).select_related(
        "user"
    ):
        user = participant.user
        if user.id in excluded or user.id in seen:
            continue
        seen.add(user.id)
        recipients.append(user)
    return recipients


def notify_chat_room_members(
    chat_room: ChatRoom,
    *,
    message: str,
    notification_type: str,
    kind: str,
    exclude_user_ids: Iterable[int] | None = None,
) -> int:
    sent = 0
    for user in collect_active_chat_room_user_ids(
        chat_room, exclude_user_ids=exclude_user_ids
    ):
        if create_notification(
            user=user,
            message=message[:255],
            notification_type=notification_type,
            target_id=chat_room.id,
            kind=kind,
        ):
            sent += 1
    return sent


def notify_users(
    users: Iterable,
    *,
    message: str,
    notification_type: str,
    kind: str,
    target_id: int | None = None,
) -> int:
    sent = 0
    seen: set[int] = set()
    for user in users:
        if user.id in seen:
            continue
        seen.add(user.id)
        if create_notification(
            user=user,
            message=message[:255],
            notification_type=notification_type,
            target_id=target_id,
            kind=kind,
        ):
            sent += 1
    return sent


def notify_all_active_users(
    *,
    message: str,
    notification_type: str,
    kind: str,
    target_id: int | None = None,
) -> int:
    users = User.objects.filter(is_active=True).only("id", "bell_bool")
    return notify_users(
        users,
        message=message,
        notification_type=notification_type,
        kind=kind,
        target_id=target_id,
    )


def was_recently_notified(
    *,
    user_id: int,
    notification_type: str,
    target_id: int | None,
    within_minutes: int = 120,
) -> bool:
    cutoff = timezone.now() - timedelta(minutes=within_minutes)
    return Notification.objects.filter(
        user_id=user_id,
        notification_type=notification_type,
        target_id=target_id,
        created_at__gte=cutoff,
    ).exists()
