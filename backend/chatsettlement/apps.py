# chatsettlement/apps.py
# chatsettlement 앱 설정을 정의하는 파일입니다.

from django.apps import AppConfig  # 앱 설정을 위한 기본 클래스


class ChatsettlementConfig(AppConfig):
    # 앱의 파이썬 경로를 나타내는 변수입니다.
    default_auto_field = "django.db.models.BigAutoField"
    # 앱 이름을 나타내는 변수입니다.
    name = "chatsettlement"
