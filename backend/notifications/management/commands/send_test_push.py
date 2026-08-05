"""Expo Push 테스트 발송."""

from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand, CommandError

from notifications.models import DeviceToken, Notification
from notifications.push import dispatch_push_for_notification

User = get_user_model()


class Command(BaseCommand):
    help = "등록된 Expo Push Token으로 테스트 OS 알림을 발송합니다."

    def add_arguments(self, parser):
        parser.add_argument("--email", required=True, help="대상 사용자 이메일")
        parser.add_argument(
            "--message",
            default="ANY-WAY OS 푸시 테스트 알림입니다.",
            help="알림 본문",
        )

    def handle(self, *args, **options):
        email = options["email"]
        message = options["message"]

        try:
            user = User.objects.get(email=email)
        except User.DoesNotExist as exc:
            raise CommandError(f"사용자를 찾을 수 없습니다: {email}") from exc

        active_tokens = DeviceToken.objects.filter(user=user, is_active=True).count()
        if active_tokens == 0:
            raise CommandError(
                f"{email} 사용자에게 활성 Expo Push Token이 없습니다. "
                "실기기 앱에서 로그인 후 알림 권한을 허용해 주세요."
            )

        notification = Notification.objects.create(
            user=user,
            message=message[:255],
            notification_type="system",
        )
        dispatch_push_for_notification(notification)

        self.stdout.write(
            self.style.SUCCESS(
                f"테스트 푸시를 발송했습니다. (user={email}, tokens={active_tokens})"
            )
        )
