# chatsettlement/tasks.py
# Celery 비동기 태스크 정의 파일입니다.

from celery import shared_task

from .scheduler_services import (
    process_departure_reminders,
    process_deposit_reminders,
    process_expired_chat_rooms,
    process_settlement_start_reminders,
)


@shared_task(name="chatsettlement.tasks.process_departure_reminders_task")
def process_departure_reminders_task() -> dict:
    return process_departure_reminders()


@shared_task(name="chatsettlement.tasks.process_expired_chat_rooms_task")
def process_expired_chat_rooms_task() -> dict:
    return process_expired_chat_rooms()


@shared_task(name="chatsettlement.tasks.process_settlement_start_reminders_task")
def process_settlement_start_reminders_task() -> dict:
    return process_settlement_start_reminders()


@shared_task(name="chatsettlement.tasks.process_deposit_reminders_task")
def process_deposit_reminders_task() -> dict:
    return process_deposit_reminders()
