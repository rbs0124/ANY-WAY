import os

from django.core.wsgi import get_wsgi_application

# 1. Django 설정 파일 지정 (asgi.py와 동일)
# 'DJANGO_SETTINGS_MODULE' 환경 변수를 'config.settings'로 설정합니다.
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'config.settings')

# 2. WSGI 애플리케이션 로드
# get_wsgi_application() 함수를 호출하여
# Django 프로젝트를 WSGI 표준에 맞게 실행할 수 있는 'application' 객체를 생성합니다.
# 동기 서버(예: Gunicorn)가 이 'application'을 사용하여 프로젝트를 실행합니다.
application = get_wsgi_application()