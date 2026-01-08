# ANY-WAY Backend (Django)
uv(우브) 기반 의존성/실행 관리를 사용하는 Django 백엔드입니다. 개발자가 동일한 환경에서 빠르게 작업하고, 품질 도구(ruff/pyright)를 쉽게 실행할 수 있도록 구성했습니다.

## 요구 사항
- Python 3.13 이상
- uv 설치(권장)
  - macOS/Linux: `curl -LsSf https://astral.sh/uv/install.sh | sh`
  - Windows(PowerShell): `iwr https://astral.sh/uv/install.ps1 -UseBasicParsing | iex`
  - 설치 확인: `uv --version`

## 빠른 시작
1. 프로젝트 루트(backend 디렉터리)로 이동
   - 예: `cd ANY-WAY/backend`

2. 기본 의존성 설치(런타임만)
    - `uv sync`

3. 개발 도구 포함 설치(권장: ruff/pyright/black 등)
    - `uv sync --extra dev`

4. DB 준비
    - `uv run python manage.py migrate`

5. 개발 서버 실행
    - `uv run python manage.py runserver 0.0.0.0:8000`

6. 환경 변수(.env)
    - backend/.env 파일을 생성해 필요한 값 설정(예시)
        - `SECRET_KEY=랜덤_시크릿_키`
        - `DJANGO_ALLOWED_HOSTS=localhost,127.0.0.1`
        - `DEFAULT_FROM_EMAIL=no-reply@example.com`
    - 프로덕션에서는 반드시 안전한 방식으로 관리

## 의존성 프로파일(선택 설치)
pyproject.toml의 선택 의존성 그룹을 조합해 설치할 수 있습니다.

- 개발 도구(dev): ruff/pyright/black/flake8/isort/coverage/Debug Toolbar
  - `uv sync --extra dev`
- PostgreSQL(psycopg3)
  - `uv sync --extra postgres`
- Redis(캐시/세션/브로커)
  - `uv sync --extra redis`
- Celery(작업 큐) + Redis
  - `uv sync --extra celery`
- S3 등 오브젝트 스토리지
  - `uv sync --extra aws`
- 이메일(Anymail)
  - `uv sync --extra email`
- Gmail API
  - `uv sync --extra gmail`
- 운영 서버(Gunicorn)
  - `uv sync --extra prod`
- 관측/모니터링(Sentry)
  - `uv sync --extra sentry`
- HTTP 클라이언트(Requests)
  - `uv sync --extra http`

예시) 개발 + Postgres + Redis 세트
- `uv sync --extra dev --extra postgres --extra redis`

## uv 명령 예시 모음
- 모든 의존성 동기화(기본)
  - `uv sync`
- 특정 그룹 추가 설치(여러 개 가능)
  - `uv sync --extra dev --extra aws`
- 임시로 특정 명령 실행(venv 자동 사용)
  - `uv run python manage.py shell`
  - `uv run python manage.py migrate`
  - `uv run python manage.py runserver`
- 패키지 추가/제거(선택)
  - `uv add <패키지>`
  - `uv remove <패키지>`

## 코드 품질 도구
아래 설정은 pyproject.toml(ruff) / pyrightconfig.json(pyright)에 정의되어 있습니다.

### ruff (린트 & 포맷)
- 사용 목적: 린트(문법/스타일/버그 가능성 점검) + 포맷팅
- 주요 명령(개발 도구 설치 필요: `uv sync --extra dev`)
  - 린트 점검: `uv run ruff check .`
  - 자동 포맷: `uv run ruff format .`
  - 특정 파일만: `uv run ruff check path/to/file.py`
  - 버전 확인: `uv run ruff --version`
- 설정 위치: pyproject.toml의 [tool.ruff]
  - line-length = 88 (Black과 맞춤)
  - target-version = "py311" (프로젝트에서 사용하는 파이썬 버전에 맞춰 파서/규칙 적용)
  - exclude = ["build", "dist", ".venv", "__pycache__", "env", ".eggs"] (린트 제외 경로)
  - per-file-ignores: 마이그레이션 파일에 한해 일부 규칙 무시(F401/F403/E501)
- 팁
  - commit 전에 `uv run ruff check . && uv run ruff format .` 실행을 추천

### pyright (정적 타입 점검)
- 사용 목적: 타입 힌트 기반의 정적 분석으로 오류를 사전에 발견
- 주요 명령(개발 도구 설치 필요: `uv sync --extra dev`)
  - 전체 검사: `uv run pyright`
  - 특정 디렉터리: `uv run pyright support/`
- 설정 파일: pyrightconfig.json
  - typeCheckingMode: "basic" (필요 시 strict로 상향 가능)
  - pythonVersion: "3.11" (프로젝트 런타임 버전에 맞춰 조정)
  - exclude: 마이그레이션, 빌드 산출물, venv 등
  - 일부 경고 조정(report* 옵션): 팀 선호에 따라 조절 가능

## 자주 쓰는 관리 명령(uv run 사용)
- DB 마이그레이션 생성/적용
  - `uv run python manage.py makemigrations`
  - `uv run python manage.py migrate`
- 슈퍼유저 생성
  - `uv run python manage.py createsuperuser`
- Django 쉘
  - `uv run python manage.py shell_plus` (django-extensions 사용 시)
  - `uv run python manage.py shell` (기본)
- 정적/미디어 파일(개발)
  - DEBUG=True 상태에서 `MEDIA_URL`, `MEDIA_ROOT` 자동 서빙
- 테스트(기본 Django 테스트 러너)
  - `uv run python manage.py test`

## 운영 관련 팁
- DEBUG=False, ALLOWED_HOSTS 반드시 환경 변수로 설정
- SECRET_KEY는 절대 저장소에 커밋하지 않기
- 스토리지는 개발/운영 분리(S3 등 사용 시 `--extra aws` 설치 및 환경 변수 설정)
- 로그/모니터링: `--extra sentry` 설치 후 DSN 환경변수에 등록

## 트러블슈팅
- uv가 인식되지 않을 때
  - PATH 반영 후 새 터미널 실행, `uv --version` 재확인
  - 임시로 pip 사용 가능하지만, 프로젝트 표준은 uv 권장
- Windows에서 권한/경로 문제
  - PowerShell 관리자 모드 또는 개발자 모드 활용
  - 경로에 한글/공백이 포함된 경우 오류가 날 수 있으니 주의
- ruff/pyright 미동작
  - `uv sync --extra dev`로 설치 여부 확인
  - `uv run ruff --version`, `uv run pyright --version` 확인

## 참고
- 의존성/도구 설정: `pyproject.toml`
- 타입체크 설정: `pyrightconfig.json`
- SMTP/Gmail 등 이메일 발송: `README_SMTP.md`, `README_GMAIL_API.md`
- Support 모듈 API 명세: `DOCUMENTATION/SUPPORT_API_SPEC.md`

필요한 추가 스크립트(예: pre-commit 훅, CI 파이프라인 템플릿)나 특정 환경 가이드를 원하시면 요청해 주세요. 팀 워크플로에 맞춰 바로 추가해 드릴 수 있습니다.