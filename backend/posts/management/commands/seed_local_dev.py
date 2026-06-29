"""
로컬 개발용 기초 데이터 시드.

분석 결과, `Post`(공고) 생성 시 **별도의 카테고리·지역·학교 등 FK 참조 테이블은 없습니다.**
필요한 것은 다음뿐입니다.

- **인증된 User** (요청 사용자; 관리자/일반 계정은 직접 생성)
- **UserNotificationSettings** (참여/알림 플로우에서 `get_or_create`로 보완되지만,
  미리 만들어 두면 조회·테스트가 단순해짐)
- **DB 스키마**: `Post.chatroom` → `chatsettlement.ChatRoom` FK (`posts` 0003 마이그레이션) 적용 필수

사용법::

    python manage.py seed_local_dev
    python manage.py seed_local_dev --email admin@example.com
"""

from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand

from users.models import UserNotificationSettings

User = get_user_model()


class Command(BaseCommand):
    help = "로컬 테스트용 보조 데이터(UserNotificationSettings 등)를 채웁니다."

    def add_arguments(self, parser):
        parser.add_argument(
            "--email",
            type=str,
            default=None,
            help="특정 사용자만 시드할 때 이메일 지정 (미지정 시 전체 사용자)",
        )

    def handle(self, *args, **options):
        email = options.get("email")
        users = User.objects.all()
        if email:
            users = users.filter(email=email)
        if not users.exists():
            self.stdout.write(
                self.style.WARNING(
                    "시드할 사용자가 없습니다. 먼저 createsuperuser 등으로 계정을 만드세요."
                )
            )
            return

        created = 0
        for user in users:
            _, was_created = UserNotificationSettings.objects.get_or_create(user=user)
            if was_created:
                created += 1

        self.stdout.write(
            self.style.SUCCESS(
                f"UserNotificationSettings: {users.count()}명 중 신규 생성 {created}건"
            )
        )
        self.stdout.write(
            "공고(Post) 자체는 카테고리/지역 등 사전 행이 필요 없습니다. "
            "`python manage.py migrate` 로 posts 0003(chatroom FK) 적용 여부를 확인하세요."
        )
