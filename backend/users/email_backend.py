import ssl

import certifi
from django.conf import settings
from django.core.mail.backends.smtp import EmailBackend as DjangoSMTPEmailBackend


def build_smtp_ssl_context() -> ssl.SSLContext:
    if getattr(settings, "EMAIL_SSL_INSECURE", False):
        context = ssl.create_default_context()
        context.check_hostname = False
        context.verify_mode = ssl.CERT_NONE
        return context
    return ssl.create_default_context(cafile=certifi.where())


class CertifiSMTPEmailBackend(DjangoSMTPEmailBackend):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        self._ssl_context = build_smtp_ssl_context()

    @property
    def ssl_context(self):
        return self._ssl_context
