import os

from django.core.asgi import get_asgi_application

# 1. Django 설정 파일 지정
# os.environ.setdefault: 환경 변수를 설정합니다.
# 'DJANGO_SETTINGS_MODULE'은 Django가 어떤 설정 파일(settings.py)을 참조해야 하는지 알려주는 환경 변수입니다.
# 'config.settings'는 'config' 폴더 내의 'settings.py' 파일을 의미합니다.
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'config.settings')

# 2. ASGI 애플리케이션 로드
# get_asgi_application() 함수를 호출하여
# Django 프로젝트를 ASGI 표준에 맞게 실행할 수 있는 'application' 객체를 생성합니다.
# 비동기 서버(예: Uvicorn, Daphne)가 이 'application'을 사용하여 프로젝트를 실행합니다.
application = get_asgi_application()