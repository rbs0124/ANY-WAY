"""알림 생성·발송 게이트·푸시 dispatch."""

from __future__ import annotations

import logging
from typing import Optional

from users.models import UserNotificationSettings

from .models import Notification
from .push import dispatch_push_for_notification

logger = logging.getLogger(__name__)

KIND_TO_SETTINGS_FIELD = {
    "joins_leaves": "allow_joins_leaves",
    "payment": "allow_payment",
    "departure": "allow_departure",
    "chat_messages": "allow_chat_messages",
    "system": "allow_system",
}


def should_send_notification(user, kind: str) -> bool:
    """
    마스터 스위치(User.bell_bool) + 세부 설정(UserNotificationSettings)을 함께 판정한다.
    """
    if kind not in KIND_TO_SETTINGS_FIELD:
        raise ValueError(f"Unknown notification kind: {kind}")

    if not getattr(user, "bell_bool", True):
        return False

    settings, _ = UserNotificationSettings.objects.get_or_create(user=user)
    return getattr(settings, KIND_TO_SETTINGS_FIELD[kind])


def create_notification(
    *,
    user,
    message: str,
    notification_type: str,
    target_id: int | None = None,
    kind: str | None = None,
    send_push: bool = True,
) -> Optional[Notification]:
    """
    인앱 Notification 레코드를 생성하고, 설정에 따라 Expo Push를 발송한다.

    kind가 주어지면 should_send_notification()을 통과한 경우에만 생성한다.
    """
    if kind is not None and not should_send_notification(user, kind):
        return None

    notification = Notification.objects.create(
        user=user,
        message=message[:255],
        notification_type=notification_type,
        target_id=target_id,
    )

    if send_push:
        try:
            dispatch_push_for_notification(notification)
        except Exception:
            logger.exception(
                "Push dispatch failed for notification id=%s user_id=%s",
                notification.id,
                user.id,
            )

    return notification
