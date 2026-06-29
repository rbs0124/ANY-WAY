from django.core.management.base import BaseCommand

from chatsettlement.scheduler_services import (
    process_departure_reminders,
    process_expired_chat_rooms,
)


class Command(BaseCommand):
    help = "출발 5분 전 알림 및 2시간 경과 채팅방 폭파 스케줄러를 1회 실행합니다."

    def handle(self, *args, **options):
        reminder_result = process_departure_reminders()
        destroy_result = process_expired_chat_rooms()
        self.stdout.write(
            self.style.SUCCESS(
                f"departure_reminders={reminder_result} expired_destroy={destroy_result}"
            )
        )
