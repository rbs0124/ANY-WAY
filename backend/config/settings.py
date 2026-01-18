"""Django 설정 파일.

이 파일은 프로젝트의 전반적인 설정을 담고 있습니다.

주요 변경사항:
- 개발 환경에서는 콘솔 이메일 백엔드를 사용하도록 설정되어 있어 메일 전송 시
  콘솔에 출력됩니다. 프로덕션에서는 실제 SMTP/메일 서비스로 변경해야 합니다.
"""

import os
from datetime import timedelta
from pathlib import Path

from dotenv import load_dotenv

# 프로젝트의 기준 경로
BASE_DIR = Path(__file__).resolve().parent.parent

# 개발 편의: 프로젝트 루트의 .env 파일을 자동으로 로드합니다.
# 운영 환경에서는 비밀을 안전하게 관리하는 방법(시크릿 매니저 등)을 사용하세요.
load_dotenv(str(BASE_DIR / ".env"))


# 개발용 빠른 시작 설정(프로덕션 환경에서는 주의 필요)
# 시크릿 키는 실제 운영 시 안전하게 관리하세요.
SECRET_KEY = os.getenv(
    "SECRET_KEY", "django-insecure-bd#crw0*4!c+gjrlohrzjhmqroy+o7b6&m5y-14k7h@r0%xpk8"
)

# 디버그 모드(운영 시 False로 설정)
DEBUG = True

# 개발 환경에서 에뮬레이터/기기에서 접근할 수 있도록 DEBUG일 때는 와일드카드 허용합니다.
# 주의: 운영 환경에서는 절대 '*' 를 사용하지 말고 정확한 호스트만 설정하세요.
ALLOWED_HOSTS = (
    ["*"]
    if DEBUG
    else os.getenv("DJANGO_ALLOWED_HOSTS", "").split(",")
    if os.getenv("DJANGO_ALLOWED_HOSTS")
    else []
)


# 설치된 앱들
INSTALLED_APPS = [
    "django.contrib.admin",
    "django.contrib.auth",
    "django.contrib.contenttypes",
    "django.contrib.sessions",
    "django.contrib.messages",
    "django.contrib.staticfiles",
    # Django REST framework
    "rest_framework",
    "drf_spectacular",
    "django_filters",
    "users",
    "support",
    "settlements",
    "posts",
    "notifications",
]

# 미들웨어 설정
MIDDLEWARE = [
    "django.middleware.security.SecurityMiddleware",
    "django.contrib.sessions.middleware.SessionMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
    "django.contrib.messages.middleware.MessageMiddleware",
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
]

ROOT_URLCONF = "config.urls"

# 템플릿 설정
TEMPLATES = [
    {
        "BACKEND": "django.template.backends.django.DjangoTemplates",
        "DIRS": [],
        "APP_DIRS": True,
        "OPTIONS": {
            "context_processors": [
                "django.template.context_processors.request",
                "django.contrib.auth.context_processors.auth",
                "django.contrib.messages.context_processors.messages",
            ],
        },
    },
]

WSGI_APPLICATION = "config.wsgi.application"


# 데이터베이스(PostgreSQL)
DATABASES = {
    "default": {
        "ENGINE": "django.db.backends.postgresql",
        "NAME": os.getenv("POSTGRES_DB", os.getenv("DB_NAME")),
        "USER": os.getenv("POSTGRES_USER", os.getenv("DB_USER")),
        "PASSWORD": os.getenv("POSTGRES_PASSWORD", os.getenv("DB_PASSWORD")),
        "HOST": os.getenv("POSTGRES_HOST", os.getenv("DB_HOST", "localhost")),
        "PORT": os.getenv("POSTGRES_PORT", os.getenv("DB_PORT", "5432")),
    }
}


# 비밀번호 검증 설정(기본 제공 검증기들)
AUTH_PASSWORD_VALIDATORS = [
    {
        "NAME": "django.contrib.auth.password_validation.UserAttributeSimilarityValidator",
    },
    {
        "NAME": "django.contrib.auth.password_validation.MinimumLengthValidator",
    },
    {
        "NAME": "django.contrib.auth.password_validation.CommonPasswordValidator",
    },
    {
        "NAME": "django.contrib.auth.password_validation.NumericPasswordValidator",
    },
]


# 국제화 설정
# 택시 앱의 경우 시간 정보가 중요하므로 한국 시간대 사용 (Feature Branch 반영)
LANGUAGE_CODE = "ko-kr"
TIME_ZONE = "Asia/Seoul"

# USE_I18N: 국제화(다국어 번역) 기능을 사용할지 여부
USE_I18N = True

# USE_TZ: 시간대 인식(Timezone-aware) 날짜/시간을 사용할지 여부
USE_TZ = True


# 정적/미디어 파일 URL
STATIC_URL = "static/"
MEDIA_URL = "/media/"
MEDIA_ROOT = BASE_DIR / "media"

# 이메일 설정: 환경변수로 제어합니다.
# - 개발중에는 기본값으로 콘솔 백엔드를 사용하고, 필요 시 실제 SMTP로 전환할 수 있습니다.
EMAIL_BACKEND = os.getenv(
    "EMAIL_BACKEND", "django.core.mail.backends.console.EmailBackend"
)

# SMTP 관련 설정은 다음 환경변수로 지정하세요:
# EMAIL_HOST, EMAIL_PORT, EMAIL_HOST_USER, EMAIL_HOST_PASSWORD, EMAIL_USE_TLS, EMAIL_USE_SSL
EMAIL_HOST = os.getenv("EMAIL_HOST", "localhost")
EMAIL_PORT = int(os.getenv("EMAIL_PORT", 25))
EMAIL_HOST_USER = os.getenv("EMAIL_HOST_USER", "")
EMAIL_HOST_PASSWORD = os.getenv("EMAIL_HOST_PASSWORD", "")
EMAIL_USE_TLS = os.getenv("EMAIL_USE_TLS", "False").lower() in ("1", "true", "yes")
EMAIL_USE_SSL = os.getenv("EMAIL_USE_SSL", "False").lower() in ("1", "true", "yes")
DEFAULT_FROM_EMAIL = os.getenv("DEFAULT_FROM_EMAIL", "no-reply@gs.anyang.ac.kr")
# Branding (used by HTML email helper)
SITE_NAME = os.getenv("SITE_NAME", "ANY-WAY")
# Gmail API (Service Account + Domain-wide Delegation) optional settings.
# If you switch EMAIL_BACKEND to "support.gmail_backend.GmailApiEmailBackend",
# these values will be used by the backend.
GMAIL_SERVICE_ACCOUNT_FILE = os.getenv("GMAIL_SERVICE_ACCOUNT_FILE", "")
GMAIL_DELEGATED_USER = os.getenv("GMAIL_DELEGATED_USER", "")
GMAIL_SCOPES = [
    s.strip()
    for s in os.getenv(
        "GMAIL_SCOPES", "https://www.googleapis.com/auth/gmail.send"
    ).split(",")
    if s.strip()
]


# Django REST framework 기본 설정 (개발용 간단 설정)
REST_FRAMEWORK = {
    "DEFAULT_RENDERER_CLASSES": ("rest_framework.renderers.JSONRenderer",),
    "DEFAULT_PARSER_CLASSES": ("rest_framework.parsers.JSONParser",),
    # 기본 인증 클래스에 JWT 추가(추후 토큰 기반 인증 활성화)
    "DEFAULT_AUTHENTICATION_CLASSES": (
        "rest_framework_simplejwt.authentication.JWTAuthentication",
    ),
    # 쓰로틀 설정: 로그인 시도와 같은 민감 엔드포인트에 별도 rate를 적용
    "DEFAULT_THROTTLE_CLASSES": (
        "rest_framework.throttling.AnonRateThrottle",
        "rest_framework.throttling.UserRateThrottle",
    ),
    "DEFAULT_THROTTLE_RATES": {
        "anon": "100/day",
        "user": "1000/day",
        # 'login' scope은 users.throttles.LoginRateThrottle에서 사용됩니다.
        "login": "5/min",
    },
    # Pagination 기본 설정
    "DEFAULT_PAGINATION_CLASS": "rest_framework.pagination.PageNumberPagination",
    "PAGE_SIZE": 20,
    "DEFAULT_SCHEMA_CLASS": "drf_spectacular.openapi.AutoSchema",
}


# djangorestframework-simplejwt 기본 설정 (토큰 만료 등)
SIMPLE_JWT = {
    "ACCESS_TOKEN_LIFETIME": timedelta(minutes=60),
    "REFRESH_TOKEN_LIFETIME": timedelta(days=1),
    "ROTATE_REFRESH_TOKENS": False,
}

# 기본 자동 생성되는 PK 필드 타입
DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"

# backend/config/settings.py: 커스텀 유저 모델 지정
AUTH_USER_MODEL = "users.User"
