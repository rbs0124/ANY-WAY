"""공지·문의 알림 훅."""

from __future__ import annotations

from notifications.constants import NOTIFICATION_TYPE_INQUIRY, NOTIFICATION_TYPE_SYSTEM
from notifications.helpers import notify_all_active_users
from notifications.services import create_notification

from .models import Inquiry, Notice


def notify_notice_published(notice: Notice) -> int:
    if not notice.is_active:
        return 0
    title = notice.title.strip() or "새 공지"
    message = f"[공지] {title}"[:255]
    return notify_all_active_users(
        message=message,
        notification_type=NOTIFICATION_TYPE_SYSTEM,
        kind="system",
        target_id=notice.id,
    )


def notify_inquiry_answered(inquiry: Inquiry) -> None:
    if not inquiry.admin_reply.strip():
        return
    create_notification(
        user=inquiry.user,
        message=f"문의 '{inquiry.title}'에 답변이 등록되었습니다."[:255],
        notification_type=NOTIFICATION_TYPE_INQUIRY,
        target_id=inquiry.id,
        kind="system",
    )
