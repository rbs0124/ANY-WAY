import os

"""
Django settings for config project.

"""

from datetime import timedelta
from pathlib import Path

from dotenv import load_dotenv

load_dotenv()


def _env_bool(name: str, default: bool = False) -> bool:
    raw = os.environ.get(name)
    if raw is None or str(raw).strip() == "":
        return default
    return str(raw).strip().lower() in ("true", "1", "yes", "on")


def _env_int(name: str, default: int) -> int:
    try:
        raw = os.environ.get(name)
        if raw is None or raw == "":
            return default
        return int(raw)
    except (TypeError, ValueError):
        return default

# --- 1. 기본 경로 설정 ---
# BASE_DIR: 프로젝트의 최상위 디렉토리(backend 폴더) 경로를 지정합니다.
# Path(__file__)는 이 settings.py 파일의 경로입니다.
# .resolve().parent.parent는 이 파일의 부모의 부모 폴더, 즉 'backend' 폴더를 가리킵니다.
BASE_DIR = Path(__file__).resolve().parent.parent


# --- 2. 보안 및 디버깅 설정 ---

# SECRET_KEY: Django 프로젝트의 보안을 위한 암호화 키입니다.
# Git에 올리거나 외부에 노출되어서는 안 됩니다. (운영 시에는 별도 관리 필요)
SECRET_KEY = os.environ.get(
    "SECRET_KEY",
    "django-insecure-bd#crw0*4!c+gjrlohrzjhmqroy+o7b6&m5y-14k7h@r0%xpk8",
)

# DEBUG: Render 등 배포 환경에서는 DEBUG=false env 사용
DEBUG = _env_bool("DEBUG", True)

# ALLOWED_HOSTS: Render 배포 시 RENDER_EXTERNAL_HOSTNAME 자동 허용
_allowed_hosts = (os.environ.get("ALLOWED_HOSTS") or "").strip()
if _allowed_hosts:
    ALLOWED_HOSTS = [h.strip() for h in _allowed_hosts.split(",") if h.strip()]
elif os.environ.get("RENDER_EXTERNAL_HOSTNAME"):
    ALLOWED_HOSTS = [
        os.environ["RENDER_EXTERNAL_HOSTNAME"],
        ".onrender.com",
    ]
else:
    ALLOWED_HOSTS = ["*"]
CORS_ALLOW_ALL_ORIGINS = True


# --- 3. 애플리케이션 정의 ---

# INSTALLED_APPS: 이 Django 프로젝트에 설치되어 사용될 앱 목록입니다.
# 앱을 추가/삭제할 때마다 이곳을 수정해야 합니다.
INSTALLED_APPS = [
    # Django 기본 제공 앱
    "django.contrib.admin",  # 관리자 페이지 기능
    "django.contrib.auth",  # 사용자 인증 시스템
    "django.contrib.contenttypes",  # 컨텐츠 타입 프레임워크
    "django.contrib.sessions",  # 세션 관리
    "django.contrib.messages",  # 메시지 알림 기능
    "django.contrib.staticfiles",  # 정적 파일(CSS, JS, 이미지) 관리
    # 서드파티(Third-party) 앱 (외부 라이브러리)
    "rest_framework",  # Django REST Framework (DRF), API 개발의 핵심
    "django_filters",  # django-filter: DRF에서 필터링 기능 제공
    "corsheaders",  # CORS 설정
    "drf_spectacular",  # API 문서화
    # 로컬 앱 (우리가 직접 개발하는 앱)
    "users",  # 사용자 앱 (user 관련 기능 담당)
    "posts",  # 공고 앱 (post 관련 기능 담당)
    "notifications",  # 알림기능(추가)
    "support",  # 고객지원(추가)
    "chatsettlement",  # 채팅 정산 기능
]


# --- 4. 미들웨어 설정 ---

# MIDDLEWARE: 요청(Request)이 View로 전달되기 전,
# 그리고 응답(Response)이 브라우저로 가기 전에 거치는 처리 단계들입니다.
# 순서가 중요합니다.
MIDDLEWARE = [
    "corsheaders.middleware.CorsMiddleware",
    "django.middleware.security.SecurityMiddleware",
    "whitenoise.middleware.WhiteNoiseMiddleware",
    "django.contrib.sessions.middleware.SessionMiddleware",  # 세션 처리
    "django.middleware.common.CommonMiddleware",  # 공통 설정 (예: URL 끝에 / 추가)
    "django.middleware.csrf.CsrfViewMiddleware",  # CSRF 공격 방어 (주로 폼 전송 시)
    "django.contrib.auth.middleware.AuthenticationMiddleware",  # 사용자 인증 정보 처리
    "django.contrib.messages.middleware.MessageMiddleware",  # 메시지 처리
    "django.middleware.clickjacking.XFrameOptionsMiddleware",  # 클릭재킹 공격 방어
]


# --- 5. URL 설정 ---

# ROOT_URLCONF: 최상위 URL 설정 파일의 위치를 지정합니다.
# 'config.urls'는 'config' 폴더 내의 'urls.py' 파일을 의미합니다.
ROOT_URLCONF = "config.urls"


# --- 6. 템플릿 설정 ---

# TEMPLATES: Django 템플릿(HTML 파일) 엔진에 대한 설정입니다.
TEMPLATES = [
    {
        "BACKEND": "django.template.backends.django.DjangoTemplates",
        "DIRS": [],  # 템플릿 파일이 위치할 추가 디렉토리 (현재는 앱별 templates 폴더만 사용)
        "APP_DIRS": True,  # 각 INSTALLED_APPS 내의 'templates' 폴더를 자동으로 탐색
        "OPTIONS": {
            "context_processors": [  # 템플릿에 기본적으로 전달될 컨텍스트
                "django.template.context_processors.request",
                "django.contrib.auth.context_processors.auth",
                "django.contrib.messages.context_processors.messages",
            ],
        },
    },
]


# --- 7. WSGI 설정 ---

# WSGI_APPLICATION: WSGI 서버(예: Gunicorn)가 사용할 애플리케이션의 위치를 지정합니다.
WSGI_APPLICATION = "config.wsgi.application"


# --- 8. 데이터베이스 설정 ---

DATABASE_URL = os.environ.get("DATABASE_URL")
if DATABASE_URL:
    import dj_database_url

    DATABASES = {
        "default": dj_database_url.parse(DATABASE_URL, conn_max_age=600),
    }
else:
    DATABASES = {
        "default": {
            "ENGINE": "django.db.backends.postgresql",
            "NAME": os.environ.get("DB_NAME"),
            "USER": os.environ.get("DB_USER"),
            "PASSWORD": os.environ.get("DB_PASSWORD"),
            "HOST": os.environ.get("DB_HOST"),
            "PORT": os.environ.get("DB_PORT", "5432"),
        }
    }

# --- 9. 비밀번호 유효성 검사 ---

# AUTH_PASSWORD_VALIDATORS: 사용자의 비밀번호 생성 시 적용할 유효성 검사 규칙입니다.
AUTH_PASSWORD_VALIDATORS = [
    {
        "NAME": "django.contrib.auth.password_validation.UserAttributeSimilarityValidator",  # 사용자 정보와 유사성 검사
    },
    {
        "NAME": "django.contrib.auth.password_validation.MinimumLengthValidator",
        "OPTIONS": {
            "min_length": 8,
        },
    },
    {
        "NAME": "django.contrib.auth.password_validation.CommonPasswordValidator",  # 흔한 비밀번호 검사
    },
    {
        "NAME": "django.contrib.auth.password_validation.NumericPasswordValidator",  # 숫자로만 구성되었는지 검사
    },
]


# --- 10. 국제화(i18n) 및 현지화(l10n) 설정 ---

# LANGUAGE_CODE: 기본 언어 설정 (예: 'en-us', 'ko-kr')
# 관리자 페이지나 기본 오류 메시지 등이 이 언어로 표시됩니다.
LANGUAGE_CODE = "ko-kr"

# TIME_ZONE: 서버의 기본 시간대 설정
# 택시 앱의 경우 '10시 이후' 등 시간 정보가 매우 중요하므로,
# 'UTC'(세계 표준시) 대신 'Asia/Seoul'(한국 시간)로 설정하는 것이 필수입니다.
TIME_ZONE = "Asia/Seoul"

# USE_I18N: 국제화(다국어 번역) 기능을 사용할지 여부
USE_I18N = True

# USE_TZ: 시간대 인식(Timezone-aware) 날짜/시간을 사용할지 여부
# True로 설정하면 Django가 DB에 시간을 UTC로 저장하고,
# 화면에 표시할 때는 TIME_ZONE에 맞춰 변환해 줍니다. (권장)
USE_TZ = True


# --- 11. 정적 파일(Static files) 설정 ---

# STATIC_URL: 정적 파일(CSS, JS, 이미지)을 서빙할 때 사용할 기본 URL 경로
# 예: /static/css/style.css
STATIC_URL = "static/"
STATIC_ROOT = BASE_DIR / "staticfiles"

# 업로드 파일(정산 캡처 등): DEBUG일 때 urls.py에서 MEDIA 서빙
MEDIA_URL = "/media/"
MEDIA_ROOT = BASE_DIR / "media"


# --- 12. 기본 Primary Key 설정 ---

# DEFAULT_AUTO_FIELD: 모델 생성 시 자동으로 추가되는
# 기본 키(Primary Key, ID) 필드의 타입을 지정합니다.
DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"  # 64비트 정수(Big AutoField)


# --- 13. Django REST Framework (DRF) 설정 ---

# REST_FRAMEWORK: DRF 라이브러리에 대한 전역 설정입니다.
REST_FRAMEWORK = {
    # DEFAULT_PERMISSION_CLASSES: API에 대한 기본 접근 권한 설정
    # - 'rest_framework.permissions.AllowAny': 누구나 접근 가능 (기본값)
    # - 'rest_framework.permissions.IsAuthenticated': 인증된 사용자만 접근 가능
    # - 'rest_framework.permissions.IsAuthenticatedOrReadOnly': 인증 시 C/U/D 가능, 비인증 시 R(읽기)만 가능
    "DEFAULT_PERMISSION_CLASSES": [
        "rest_framework.permissions.AllowAny",
    ],
    # DEFAULT_AUTHENTICATION_CLASSES: 기본 인증 방식 설정(JWT 사용)
    "DEFAULT_AUTHENTICATION_CLASSES": [
        "rest_framework_simplejwt.authentication.JWTAuthentication",
    ],
    # DEFAULT_THROTTLE_RATES: API 요청 제한 속도 설정
    "DEFAULT_THROTTLE_RATES": {
        "anon": "100/day",
        "user": "1000/day",
        "login": "5/min",
    },
}

# --- 14. JWT (Simple JWT) ---
# .env 예: JWT_ACCESS_TOKEN_LIFETIME=60 (분), JWT_REFRESH_TOKEN_LIFETIME=7 (일)

SIMPLE_JWT = {
    "ACCESS_TOKEN_LIFETIME": timedelta(
        minutes=_env_int("JWT_ACCESS_TOKEN_LIFETIME", 60)
    ),
    "REFRESH_TOKEN_LIFETIME": timedelta(
        days=_env_int("JWT_REFRESH_TOKEN_LIFETIME", 7)
    ),
    "ROTATE_REFRESH_TOKENS": False,
    "BLACKLIST_AFTER_ROTATION": False,
    "AUTH_HEADER_TYPES": ("Bearer",),
}

SOCKET_SERVER_URL = os.environ.get(
    "SOCKET_SERVER_URL",
    "http://100.127.6.89:3001",
)

# --- 15. 커스텀 유저 모델 설정 ---
# 'users' 앱의 'User' 모델을 통합 인증 모델로 사용합니다.
AUTH_USER_MODEL = "users.User"

# --- 16. 이메일 설정 ---

EMAIL_HOST = (os.environ.get("EMAIL_HOST") or "").strip() or None
EMAIL_PORT = _env_int("EMAIL_PORT", 587)
EMAIL_USE_TLS = _env_bool("EMAIL_USE_TLS", False)
EMAIL_USE_SSL = _env_bool("EMAIL_USE_SSL", False)
EMAIL_HOST_USER = (os.environ.get("EMAIL_HOST_USER") or "").strip() or None
EMAIL_HOST_PASSWORD = os.environ.get("EMAIL_HOST_PASSWORD") or None
EMAIL_TIMEOUT = _env_int("EMAIL_TIMEOUT", 30)
EMAIL_SSL_INSECURE = _env_bool("EMAIL_SSL_INSECURE", False)
SITE_NAME = (os.environ.get("SITE_NAME") or "").strip() or "ANY-WAY"

_explicit_email_backend = (os.environ.get("EMAIL_BACKEND") or "").strip()
if _explicit_email_backend in {
    "django.core.mail.backends.smtp.EmailBackend",
    "users.email_backend.CertifiSMTPEmailBackend",
}:
    EMAIL_BACKEND = "users.email_backend.CertifiSMTPEmailBackend"
elif _explicit_email_backend:
    EMAIL_BACKEND = _explicit_email_backend
elif EMAIL_HOST:
    EMAIL_BACKEND = "users.email_backend.CertifiSMTPEmailBackend"
elif DEBUG:
    EMAIL_BACKEND = "django.core.mail.backends.console.EmailBackend"
else:
    EMAIL_BACKEND = "django.core.mail.backends.smtp.EmailBackend"

_default_from = (os.environ.get("DEFAULT_FROM_EMAIL") or "").strip()
if _default_from:
    DEFAULT_FROM_EMAIL = _default_from
elif EMAIL_HOST_USER:
    DEFAULT_FROM_EMAIL = f"{SITE_NAME} <{EMAIL_HOST_USER}>"
else:
    DEFAULT_FROM_EMAIL = f"{SITE_NAME} <no-reply@any-way.local>"

BREVO_API_KEY = (os.environ.get("BREVO_API_KEY") or "").strip() or None
BREVO_SENDER_EMAIL = (os.environ.get("BREVO_SENDER_EMAIL") or "").strip() or None

# --- 17. Celery / Redis 스케줄러 ---
CELERY_BROKER_URL = os.environ.get("CELERY_BROKER_URL", "redis://127.0.0.1:6379/0")
CELERY_RESULT_BACKEND = os.environ.get(
    "CELERY_RESULT_BACKEND",
    "redis://127.0.0.1:6379/0",
)
CELERY_ACCEPT_CONTENT = ["json"]
CELERY_TASK_SERIALIZER = "json"
CELERY_RESULT_SERIALIZER = "json"
CELERY_TIMEZONE = TIME_ZONE
CELERY_ENABLE_UTC = True
CELERY_TASK_TRACK_STARTED = True
CELERY_TASK_TIME_LIMIT = 300

# --- 18. Expo Push Notifications ---
EXPO_PUSH_ENABLED = _env_bool("EXPO_PUSH_ENABLED", True)
EXPO_PUSH_ACCESS_TOKEN = (os.environ.get("EXPO_PUSH_ACCESS_TOKEN") or "").strip()

# Render 스테이징: 정산 이미지 등 업로드 파일 Django에서 서빙
SERVE_MEDIA = _env_bool("SERVE_MEDIA", False)
