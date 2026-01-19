import os
from pathlib import Path

from dotenv import load_dotenv

load_dotenv()

# --- 1. 기본 경로 설정 ---
# BASE_DIR: 프로젝트의 최상위 디렉토리(backend 폴더) 경로를 지정합니다.
# Path(__file__)는 이 settings.py 파일의 경로입니다.
# .resolve().parent.parent는 이 파일의 부모의 부모 폴더, 즉 'backend' 폴더를 가리킵니다.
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
    # 로컬 앱 (우리가 직접 개발하는 앱)
    "users",  # 사용자 앱 (user 관련 기능 담당)
    "posts",  # 공고 앱 (post 관련 기능 담당)
    "support",  # 고객 지원 앱
    "notifications",  # 알림 앱
    "settlements",  # 정산 앱
]

AUTH_USER_MODEL = "users.User"

# --- 4. 미들웨어 설정 ---

# MIDDLEWARE: 요청(Request)이 View로 전달되기 전,
# 그리고 응답(Response)이 브라우저로 가기 전에 거치는 처리 단계들입니다.
# 순서가 중요합니다.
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


# --- 8. 데이터베이스 설정 ---

if os.environ.get("DB_NAME"):
    DATABASES = {
        "default": {
            "ENGINE": "django.db.backends.postgresql",
            "NAME": os.environ.get("DB_NAME"),  # .env에서 DB 이름 가져오기
            "USER": os.environ.get("DB_USER"),  # .env에서 ID 가져오기
            "PASSWORD": os.environ.get("DB_PASSWORD"),  # .env에서 비번 가져오기
            "HOST": os.environ.get("DB_HOST"),  # .env에서 IP 주소 가져오기
            "PORT": os.environ.get("DB_PORT", "5432"),  # 포트는 기본 5432
        }
    }
else:
    DATABASES = {
        "default": {
            "ENGINE": "django.db.backends.sqlite3",
            "NAME": BASE_DIR / "db.sqlite3",
        }
    }

# --- 9. 비밀번호 유효성 검사 ---

# AUTH_PASSWORD_VALIDATORS: 사용자의 비밀번호 생성 시 적용할 유효성 검사 규칙입니다.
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


DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"

# Django REST framework 기본 설정 (개발용 간단 설정)
REST_FRAMEWORK = {
    # DEFAULT_PERMISSION_CLASSES: API에 대한 기본 접근 권한 설정
    # - 'rest_framework.permissions.AllowAny': 누구나 접근 가능 (기본값)
    # - 'rest_framework.permissions.IsAuthenticated': 인증된 사용자만 접근 가능
    # - 'rest_framework.permissions.IsAuthenticatedOrReadOnly': 인증 시 C/U/D 가능, 비인증 시 R(읽기)만 가능
    "DEFAULT_PERMISSION_CLASSES": [
        "rest_framework.permissions.AllowAny",  # 우선 누구나 접근 가능하도록 설정
    ],
    # DEFAULT_AUTHENTICATION_CLASSES: 기본 인증 방식 설정
    "DEFAULT_AUTHENTICATION_CLASSES": [
        "rest_framework_simplejwt.authentication.JWTAuthentication",
    ],
    # DEFAULT_THROTTLE_RATES: API 요청 제한 설정
    "DEFAULT_THROTTLE_RATES": {
        "anon": "100/day",
        "user": "1000/day",
        "login": "5/min",  # 로그인 시도 제한 (분당 5회)
    },
}
