from django.core.management.base import BaseCommand

from chatsettlement.scheduler_services import (
    process_departure_reminders,
    process_deposit_reminders,
    process_expired_chat_rooms,
    process_settlement_start_reminders,
)


class Command(BaseCommand):
    help = "출발 5분 전 알림 및 2시간 경과 채팅방 폭파 스케줄러를 1회 실행합니다."

    def handle(self, *args, **options):
        reminder_result = process_departure_reminders()
        settlement_result = process_settlement_start_reminders()
        deposit_result = process_deposit_reminders()
        destroy_result = process_expired_chat_rooms()
        self.stdout.write(
            self.style.SUCCESS(
                "departure_reminders=%s settlement_reminders=%s deposit_reminders=%s expired_destroy=%s"
                % (reminder_result, settlement_result, deposit_result, destroy_result)
            )
        )
