"""알림 발송 여부를 한 곳에서 판정하는 게이트 로직."""

from users.models import UserNotificationSettings

# 발송 지점이 쓰는 알림 종류(kind) → UserNotificationSettings 세부 필드 매핑
KIND_TO_SETTINGS_FIELD = {
    "joins_leaves": "allow_joins_leaves",
    "payment": "allow_payment",
    "departure": "allow_departure",
}


def should_send_notification(user, kind: str) -> bool:
    """
    마스터 스위치(User.bell_bool) + 세부 설정(UserNotificationSettings)을 함께 판정한다.

    - bell_bool이 False면 어떤 세부 설정과 무관하게 무조건 False(전체 알림 차단).
    - bell_bool이 True면 해당 kind의 allow_* 세부 설정값을 따른다.
    """
    if kind not in KIND_TO_SETTINGS_FIELD:
        raise ValueError(f"Unknown notification kind: {kind}")

    if not getattr(user, "bell_bool", True):
        return False

    settings, _ = UserNotificationSettings.objects.get_or_create(user=user)
    return getattr(settings, KIND_TO_SETTINGS_FIELD[kind])
