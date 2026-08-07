from django.conf import settings
from django.core.mail import send_mail
from django.core.management.base import BaseCommand

from users.email_config import ensure_email_send_ready
from users.http_email import uses_http_email


class Command(BaseCommand):
    help = "Send a test email to verify SMTP settings. Usage: python manage.py send_test_email --to you@domain.tld"

    def add_arguments(self, parser):
        parser.add_argument("--to", required=True, help="Recipient email address")
        parser.add_argument(
            "--subject", default="테스트 이메일 - ANY-WAY", help="Email subject"
        )
        parser.add_argument(
            "--body",
            default="이 메일은 SMTP 설정 확인용 테스트 메일입니다. 이 메일이 수신되면 SMTP 설정이 올바릅니다.",
            help="Email body",
        )

    def handle(self, *args, **options):
        recipient = options["to"]
        subject = options["subject"]
        body = options["body"]

        self.stdout.write(f"EMAIL_BACKEND={settings.EMAIL_BACKEND}")
        self.stdout.write(f"EMAIL_HOST={settings.EMAIL_HOST}")
        self.stdout.write(f"EMAIL_USE_TLS={settings.EMAIL_USE_TLS}")
        self.stdout.write(f"DEFAULT_FROM_EMAIL={settings.DEFAULT_FROM_EMAIL}")
        self.stdout.write(f"HTTP_EMAIL(Brevo)={uses_http_email()}")

        try:
            ensure_email_send_ready()
            sent = send_mail(
                subject,
                body,
                settings.DEFAULT_FROM_EMAIL,
                [recipient],
                fail_silently=False,
            )
            # send_mail returns number of successfully delivered messages (1 if ok)
            if sent:
                self.stdout.write(
                    self.style.SUCCESS(
                        f"메일 발송 성공 (send_mail returned {sent}). 수신함을 확인하세요: {recipient}"
                    )
                )
            else:
                self.stdout.write(
                    self.style.WARNING(
                        "send_mail 호출은 성공했으나 반환값이 0입니다. 메일 백엔드 로그를 확인하세요."
                    )
                )
        except Exception as exc:
            self.stdout.write(self.style.ERROR(f"메일 발송 중 예외 발생: {exc}"))
