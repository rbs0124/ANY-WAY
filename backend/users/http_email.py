import logging

import requests
from django.conf import settings

logger = logging.getLogger(__name__)


class HttpEmailDeliveryError(Exception):
    pass


def uses_http_email() -> bool:
    return bool(getattr(settings, "BREVO_API_KEY", None))


def send_brevo_email(
    *,
    to_email: str,
    subject: str,
    text_body: str,
    html_body: str | None = None,
) -> int:
    api_key = getattr(settings, "BREVO_API_KEY", None)
    if not api_key:
        raise HttpEmailDeliveryError("BREVO_API_KEY가 설정되지 않았습니다.")

    sender_email = (
        getattr(settings, "BREVO_SENDER_EMAIL", None)
        or getattr(settings, "EMAIL_HOST_USER", None)
        or ""
    ).strip()
    if not sender_email:
        raise HttpEmailDeliveryError(
            "BREVO_SENDER_EMAIL 또는 EMAIL_HOST_USER 발신 주소가 필요합니다."
        )

    payload = {
        "sender": {
            "name": getattr(settings, "SITE_NAME", "ANY-WAY"),
            "email": sender_email,
        },
        "to": [{"email": to_email}],
        "subject": subject,
        "textContent": text_body,
    }
    if html_body:
        payload["htmlContent"] = html_body

    response = requests.post(
        "https://api.brevo.com/v3/smtp/email",
        headers={
            "api-key": api_key,
            "Content-Type": "application/json",
            "accept": "application/json",
        },
        json=payload,
        timeout=30,
    )
    if response.status_code >= 400:
        logger.error(
            "Brevo email failed for %s: status=%s body=%s",
            to_email,
            response.status_code,
            response.text,
        )
        raise HttpEmailDeliveryError(
            f"Brevo API 오류 ({response.status_code}): {response.text[:200]}"
        )
    return 1
