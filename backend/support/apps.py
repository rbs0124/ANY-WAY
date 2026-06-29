from django.apps import AppConfig


class SupportConfig(AppConfig):
    # Django 3.2+에서 기본 PK 필드 유형 지정. Pyright가 cached_property 타입으로 잘못 추론하는 경우
    # 명시적 타입 힌트를 부여하고 필요 시 경고를 무시합니다.
    default_auto_field = "django.db.models.BigAutoField"  # type: ignore[assignment]
    name = "support"
    verbose_name = "Support"

    def ready(self) -> None:
        # Place signal registrations or startup hooks here if needed.
        # from . import signals  # noqa: F401
        return
