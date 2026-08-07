import os

from celery import Celery
from celery.schedules import crontab

os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings")

app = Celery("anyway")
app.config_from_object("django.conf:settings", namespace="CELERY")
app.autodiscover_tasks()

app.conf.beat_schedule = {
    "process-departure-reminders-every-minute": {
        "task": "chatsettlement.tasks.process_departure_reminders_task",
        "schedule": crontab(minute="*"),
    },
    "process-expired-chat-rooms-every-minute": {
        "task": "chatsettlement.tasks.process_expired_chat_rooms_task",
        "schedule": crontab(minute="*"),
    },
    "process-settlement-start-reminders-every-10-min": {
        "task": "chatsettlement.tasks.process_settlement_start_reminders_task",
        "schedule": crontab(minute="*/10"),
    },
    "process-deposit-reminders-every-10-min": {
        "task": "chatsettlement.tasks.process_deposit_reminders_task",
        "schedule": crontab(minute="*/10"),
    },
}
