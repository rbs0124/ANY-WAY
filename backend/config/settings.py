"""Django 설정 파일.

이 파일은 프로젝트의 전반적인 설정을 담고 있습니다.

주요 변경사항:
- 개발 환경에서는 콘솔 이메일 백엔드를 사용하도록 설정되어 있어 메일 전송 시
  콘솔에 출력됩니다. 프로덕션에서는 실제 SMTP/메일 서비스로 변경해야 합니다.
"""

import os
from datetime import timedelta
from pathlib import Path
import os
from dotenv import load_dotenv
from datetime import timedelta


# 프로젝트의 기준 경로
BASE_DIR = Path(__file__).resolve().parent.parent

# 개발 편의: 프로젝트 루트의 .env 파일을 자동으로 로드합니다.
# 운영 환경에서는 비밀을 안전하게 관리하는 방법(시크릿 매니저 등)을 사용하세요.
load_dotenv(str(BASE_DIR / ".env"))


# 개발용 빠른 시작 설정(프로덕션 환경에서는 주의 필요)
# 시크릿 키는 실제 운영 시 안전하게 관리하세요.
SECRET_KEY = os.getenv("SECRET_KEY")

# 디버그 모드(운영 시 False로 설정)
DEBUG = True

ALLOWED_HOSTS = ['*']  # 개발 환경용 (프로덕션에서는 특정 도메인으로 제한 필요)


# 설치된 앱들
INSTALLED_APPS = [
    'django.contrib.admin',
    'django.contrib.auth',
    'django.contrib.contenttypes',
    'django.contrib.sessions',
    'django.contrib.messages',
    'django.contrib.staticfiles',

    'users',         # (필수 1) '설정' 기능 (settings 브랜치 거)
    'notifications', # (필수 2) '우체통' 기능 (logic 브랜치 거)
    'posts',         # (필수 3) '공고' 기능 (HEAD 브랜치 거)
    
    # Third-party apps
    'rest_framework',
    'corsheaders',
    'rest_framework_simplejwt',
]

# 미들웨어 설정
MIDDLEWARE = [
    'django.middleware.security.SecurityMiddleware',
    'django.contrib.sessions.middleware.SessionMiddleware',
    'corsheaders.middleware.CorsMiddleware',  # CORS 설정 (React Native와 통신)
    'django.middleware.common.CommonMiddleware',
    'django.middleware.csrf.CsrfViewMiddleware',
    'django.contrib.auth.middleware.AuthenticationMiddleware',
    'django.contrib.messages.middleware.MessageMiddleware',
    'django.middleware.clickjacking.XFrameOptionsMiddleware',
]

ROOT_URLCONF = "config.urls"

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


# Database
# https://docs.djangoproject.com/en/5.2/ref/settings/#databases

# PostgreSQL 설정
DATABASES = {
    'default': {  # .env에서 읽거나 기본값 사용
        'ENGINE': os.getenv('DB_ENGINE', 'django.db.backends.postgresql'),
        'NAME': os.getenv('DB_NAME', 'anyway_db'),
        'USER': os.getenv('DB_USER', 'postgres'),
        'PASSWORD': os.getenv('DB_PASSWORD'),
        'HOST': os.getenv('DB_HOST', 'localhost'),
        'PORT': os.getenv('DB_PORT', '5432'),
        'OPTIONS': {
            'client_encoding': 'UTF8',
        },
    }
}

# SQLite (백업용 - 필요시 주석 해제)
# DATABASES = {
#     'default': {
#         'ENGINE': 'django.db.backends.sqlite3',
#         'NAME': BASE_DIR / 'db.sqlite3',
#     }
# }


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
LANGUAGE_CODE = "en-us"

LANGUAGE_CODE = 'ko-kr'  # 한국어 설정

TIME_ZONE = 'Asia/Seoul'  # 한국 시간대

USE_I18N = True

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

DEFAULT_AUTO_FIELD = 'django.db.models.BigAutoField'

# Custom User Model
AUTH_USER_MODEL = 'users.User'  # 'users' 앱의 'User' 클래스를 기본 유저 모델로 사용

# Django REST Framework 설정
REST_FRAMEWORK = {
    'DEFAULT_AUTHENTICATION_CLASSES': [
        'rest_framework_simplejwt.authentication.JWTAuthentication',
    ],
    'DEFAULT_PERMISSION_CLASSES': [
        'rest_framework.permissions.IsAuthenticated',
    ],
    'DEFAULT_RENDERER_CLASSES': [
        'rest_framework.renderers.JSONRenderer',
    ],
}

# CORS 설정 (React Native와 통신)
CORS_ALLOWED_ORIGINS = [
    "http://localhost:3000",
    "http://127.0.0.1:3000",
    "http://localhost:8081",  # Expo 기본 포트
]
CORS_ALLOW_CREDENTIALS = True

# JWT 설정
SIMPLE_JWT = {
    'ACCESS_TOKEN_LIFETIME': timedelta(hours=1),
    'REFRESH_TOKEN_LIFETIME': timedelta(days=7),
    'ROTATE_REFRESH_TOKENS': True,
    'BLACKLIST_AFTER_ROTATION': True,
    "USER_ID_FIELD": "email",
}
