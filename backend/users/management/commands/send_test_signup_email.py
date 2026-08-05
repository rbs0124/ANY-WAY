from django.core.management.base import BaseCommand

from users.emails import send_signup_verification_email


class Command(BaseCommand):
    help = (
        "회원가입 인증코드 메일 발송 경로를 테스트합니다. "
        "Usage: python manage.py send_test_signup_email --to you@gs.anyang.ac.kr"
    )

    def add_arguments(self, parser):
        parser.add_argument("--to", required=True, help="수신 이메일 (@gs.anyang.ac.kr)")
        parser.add_argument("--code", default="123456", help="테스트 인증코드")

    def handle(self, *args, **options):
        recipient = options["to"]
        code = options["code"]

        try:
            sent = send_signup_verification_email(
                to_email=recipient,
                code=code,
                expiry_minutes=10,
                fail_silently=False,
            )
            if sent:
                self.stdout.write(
                    self.style.SUCCESS(
                        f"회원가입 인증 메일 발송 성공: {recipient} (code={code})"
                    )
                )
            else:
                self.stdout.write(
                    self.style.WARNING("발송 반환값이 0입니다. SMTP 로그를 확인하세요.")
                )
        except Exception as exc:
            self.stdout.write(self.style.ERROR(f"발송 실패: {exc}"))
