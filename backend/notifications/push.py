"""Expo Push Notification 발송."""

from __future__ import annotations

import logging
from typing import Any

import requests
from django.conf import settings

from .constants import PUSH_TITLE_BY_TYPE
from .models import DeviceToken, Notification

logger = logging.getLogger(__name__)

EXPO_PUSH_URL = "https://exp.host/--/api/v2/push/send"
EXPO_PUSH_BATCH_SIZE = 100
EXPO_PUSH_TOKEN_PREFIX = "ExponentPushToken["


def _is_valid_expo_push_token(token: str) -> bool:
    return isinstance(token, str) and token.startswith(EXPO_PUSH_TOKEN_PREFIX)


def _build_push_data(notification: Notification) -> dict[str, str]:
    """Expo/FCM 호환을 위해 data 값은 모두 문자열로 전달합니다."""
    data: dict[str, str] = {
        "notificationId": str(notification.id),
        "notification_type": notification.notification_type,
    }
    if notification.target_id is not None:
        data["target_id"] = str(notification.target_id)
        from chatsettlement.models import ChatRoom

        room = (
            ChatRoom.objects.filter(id=notification.target_id)
            .only("ride_post_id")
            .first()
        )
        if room and room.ride_post_id is not None:
            data["ride_post_id"] = str(room.ride_post_id)
    return data


def _send_expo_push_batch(messages: list[dict[str, Any]]) -> list[dict[str, Any]]:
    if not messages:
        return []

    headers = {
        "Accept": "application/json",
        "Accept-Encoding": "gzip, deflate",
        "Content-Type": "application/json",
    }
    access_token = getattr(settings, "EXPO_PUSH_ACCESS_TOKEN", "") or ""
    if access_token:
        headers["Authorization"] = f"Bearer {access_token}"

    try:
        response = requests.post(
            EXPO_PUSH_URL,
            json=messages,
            headers=headers,
            timeout=5,
        )
        response.raise_for_status()
        payload = response.json()
    except Exception as exc:
        logger.warning("Expo push request failed: %s", exc)
        return []

    ticket_data = payload.get("data")
    if not isinstance(ticket_data, list):
        return []
    return ticket_data


def _deactivate_invalid_tokens(tokens: list[str], tickets: list[dict[str, Any]]) -> None:
    invalid_tokens: list[str] = []
    for token, ticket in zip(tokens, tickets):
        if ticket.get("status") != "error":
            continue
        details = ticket.get("details") or {}
        if details.get("error") in {"DeviceNotRegistered", "InvalidCredentials"}:
            invalid_tokens.append(token)

    if invalid_tokens:
        DeviceToken.objects.filter(token__in=invalid_tokens).update(is_active=False)
        logger.info("Deactivated %s invalid Expo push token(s)", len(invalid_tokens))


def dispatch_push_for_notification(notification: Notification) -> None:
    """Notification DB 레코드 생성 직후 Expo Push를 발송합니다."""
    if not getattr(settings, "EXPO_PUSH_ENABLED", True):
        return

    device_tokens = list(
        DeviceToken.objects.filter(
            user=notification.user,
            is_active=True,
        ).values_list("token", flat=True)
    )
    if not device_tokens:
        return

    title = PUSH_TITLE_BY_TYPE.get(notification.notification_type, "ANY-WAY")
    data = _build_push_data(notification)
    unread_count = Notification.objects.filter(
        user=notification.user,
        is_read=False,
    ).count()

    messages: list[dict[str, Any]] = []
    sent_tokens: list[str] = []
    for token in device_tokens:
        if not _is_valid_expo_push_token(token):
            continue
        message: dict[str, Any] = {
            "to": token,
            "title": title,
            "body": notification.message,
            "sound": "default",
            "priority": "high",
            "data": data,
            "channelId": "default",
            "_contentAvailable": True,
        }
        if unread_count > 0:
            message["badge"] = unread_count
        messages.append(message)
        sent_tokens.append(token)

    for start in range(0, len(messages), EXPO_PUSH_BATCH_SIZE):
        batch = messages[start : start + EXPO_PUSH_BATCH_SIZE]
        batch_tokens = sent_tokens[start : start + EXPO_PUSH_BATCH_SIZE]
        tickets = _send_expo_push_batch(batch)
        if tickets:
            for token, ticket in zip(batch_tokens, tickets):
                if ticket.get("status") == "error":
                    logger.warning(
                        "Expo push ticket error token=%s… message=%s details=%s",
                        token[:28],
                        ticket.get("message"),
                        ticket.get("details"),
                    )
            _deactivate_invalid_tokens(batch_tokens, tickets)
