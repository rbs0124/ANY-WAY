from django.conf import settings


class EmailNotConfiguredError(Exception):
    pass


def is_console_email_backend() -> bool:
    backend = str(getattr(settings, "EMAIL_BACKEND", "")).lower()
    return "console" in backend


def is_smtp_email_backend() -> bool:
    backend = str(getattr(settings, "EMAIL_BACKEND", "")).lower()
    return "smtp" in backend


def is_local_smtp_host(host: str | None) -> bool:
    if not host:
        return False
    normalized = host.strip().lower()
    return normalized in {"localhost", "127.0.0.1", "host.docker.internal"}


def ensure_email_send_ready() -> None:
    if getattr(settings, "BREVO_API_KEY", None):
        sender = (
            getattr(settings, "BREVO_SENDER_EMAIL", None)
            or getattr(settings, "EMAIL_HOST_USER", None)
        )
        if not sender:
            raise EmailNotConfiguredError(
                "BREVO_SENDER_EMAIL 또는 EMAIL_HOST_USER 발신 주소를 설정하세요."
            )
        return

    if is_console_email_backend():
        return

    if not is_smtp_email_backend():
        return

    host = getattr(settings, "EMAIL_HOST", None)
    if not host:
        raise EmailNotConfiguredError(
            "EMAIL_HOST가 설정되지 않았습니다. backend/.env 파일에 SMTP 호스트를 추가하세요."
        )

    if getattr(settings, "EMAIL_USE_TLS", False) and getattr(
        settings, "EMAIL_USE_SSL", False
    ):
        raise EmailNotConfiguredError(
            "EMAIL_USE_TLS와 EMAIL_USE_SSL을 동시에 True로 설정할 수 없습니다."
        )

    if not is_local_smtp_host(host):
        if not getattr(settings, "EMAIL_HOST_USER", None):
            raise EmailNotConfiguredError(
                "EMAIL_HOST_USER가 설정되지 않았습니다. SMTP 계정 이메일을 .env에 추가하세요."
            )
        if not getattr(settings, "EMAIL_HOST_PASSWORD", None):
            raise EmailNotConfiguredError(
                "EMAIL_HOST_PASSWORD가 설정되지 않았습니다. SMTP 앱 비밀번호를 .env에 추가하세요."
            )

    if not getattr(settings, "DEFAULT_FROM_EMAIL", None):
        raise EmailNotConfiguredError(
            "DEFAULT_FROM_EMAIL이 설정되지 않았습니다. 발신 주소를 .env에 추가하세요."
        )
