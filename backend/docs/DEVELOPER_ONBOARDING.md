
# ANY-WAY Backend 개발 온보딩 가이드



이 문서는 로컬에서 Django 백엔드를 실행하고, 슈퍼유저를 생성하며, Postman/Bruno로 API를 테스트하는 전 과정을 한 곳에 정리한 개발자용 온보딩 가이드입니다. 이메일 테스트(MailHog), 코드 품질 도구(ruff/pyright), VS Code 연동 팁도 포함합니다.



관련 상세 문서:

- docs/README_UV.md
- docs/SUPPORT_API_SPEC.md
- docs/MAILHOG_SETUP.md


## 0. 사전 준비물

- Python 3.13+
- uv (권장)
  - macOS/Linux: `curl -LsSf https://astral.sh/uv/install.sh | sh`

  - Windows(PowerShell): `iwr https://astral.sh/uv/install.ps1 -UseBasicParsing | iex`

  - 확인: `uv --version`

- Git, VS Code(또는 선호 IDE), Postman 또는 Bruno

- MailHog (Windows: Chocolatey 설치 또는 mailhog.exe 직접 실행 권장 — Docker 미사용)


## 1. 레포지토리 구조(백엔드 위주)

- ANY-WAY/backend

  - manage.py, config/ (settings/urls 등)

  - apps: users/, support/

  - docs/: 본 문서, README_UV.md, SUPPORT_API_SPEC.md, MAILHOG_SETUP.md

  - pyproject.toml, pyrightconfig.json

  - api/: 단일 API 컬렉션 JSON (ANY-WAY(User, Support) API Testing.json)


## 2. 로컬 개발 환경 세팅

1) 백엔드 디렉터리로 이동
- cd ANY-WAY/backend

2) 의존성 설치
- 런타임만: `uv sync`
- 개발 도구 포함(권장): `uv sync --extra dev`



3) .env 설정

- 경로: `ANY-WAY/backend/.env`

- 최소 예시(콘솔 백엔드로 메일 출력)

  - SECRET_KEY=개발_시크릿_키

  - DJANGO_ALLOWED_HOSTS=localhost,127.0.0.1

  - DEFAULT_FROM_EMAIL=no-reply@local.test

  - EMAIL_BACKEND=django.core.mail.backends.console.EmailBackend

- MailHog를 쓸 경우 .env 스니펫은 docs/MAILHOG_SETUP.md 참고



SECRET_KEY가 없다면 간단히 생성해 넣어주세요:

- uv run python -c "import secrets;print(secrets.token_urlsafe(50))"



4) DB 준비

- `uv run python manage.py migrate`



5) 개발 서버 실행

- `uv run python manage.py runserver 0.0.0.0:8000`

- 브라우저로 http://localhost:8000 확인





## 3. Django 슈퍼유저 생성



관리자 페이지(/admin) 접속용 계정을 생성합니다.



- `uv run python manage.py createsuperuser`

  - 이메일/비밀번호 입력 후 생성

- 접속: http://localhost:8000/admin

  - is_staff=True 권한 계정으로 관리자 전용 API도 테스트 가능





## 4. 인증(JWT) 및 토큰 발급



토큰 엔드포인트(Email 기반, users.views.EmailTokenObtainPairView):

- 발급: POST /api/token/

- 갱신: POST /api/token/refresh/



요청 예시(발급):

- URL: http://localhost:8000/api/token/

- Body(JSON):

  {

    "email": "you@example.com",

    "password": "your_password"

  }

- 응답:

  {

    "access": "...",

    "refresh": "..."

  }



이후 API 호출 시 Authorization 헤더에 Bearer 액세스 토큰을 포함합니다:

- Authorization: Bearer <access>





## 5. API 테스트 (Postman/Bruno)

컬렉션 파일 위치(단일):
- ANY-WAY/backend/api/ANY-WAY(User, Support) API Testing.json (Postman/Bruno에서 import 가능)

권장 환경 변수(Postman 예시):
- base_url = http://localhost:8000
- access_token = <로그인 후 받은 access 토큰>



User API 빠른 참조:
- POST /api/users/register/ — 계정 생성 {"email","password"}
- POST /api/token/ — JWT 발급 {"email","password"}
- POST /api/token/refresh/ — JWT 갱신 {"refresh"}
- POST /api/users/password/request/ — 인증코드 발송 {"email"}
- POST /api/users/password/verify/ — 인증코드 검증 {"email","code"}
- POST /api/users/password/resend/ — 인증코드 재발송 {"email"}
- POST /api/users/password/confirm/ — 새 비밀번호 설정 {"email","new_password"}
- POST /api/users/account/delete/ — 계정 탈퇴(인증 필요) {"password"}

Support API 빠른 참조(상세는 docs/SUPPORT_API_SPEC.md 참고):

- Public

  - GET /api/support/notices/

  - GET /api/support/notices/{id}/

  - GET /api/support/faqs/

  - GET /api/support/faqs/{id}/

  - GET /api/support/terms/current/
  - GET /api/support/terms/{type}/latest/
- 사용자(로그인 필요)

  - POST /api/support/inquiries/ (multipart/form-data, 키: attachments[])

  - GET /api/support/inquiries/mine/

  - GET /api/support/inquiries/mine/{id}/

- 관리자(is_staff 필요)

  - GET /api/support/admin/inquiries/

  - PATCH/PUT /api/support/admin/inquiries/{id}/ (status, admin_reply)

  - GET/POST /api/support/admin/notices/
  - GET/PATCH/PUT/DELETE /api/support/admin/notices/{id}/
  - GET/POST /api/support/admin/faqs/
  - GET/PATCH/PUT/DELETE /api/support/admin/faqs/{id}/
  - GET/POST /api/support/admin/terms/
  - GET/PATCH/PUT/DELETE /api/support/admin/terms/{id}/

첨부 업로드(Postman) 예시:

- 요청: POST /api/support/inquiries/

- Body: form-data

  - Key: title (text)

  - Key: content (text)

  - Key: attachments[] (file) 여러 개 추가 가능

- 제약(기본 정책): 파일 당 최대 20MB, 최대 10개, 허용 MIME은 docs/SUPPORT_API_SPEC.md 참고



필터/검색 예시:

- GET /api/support/notices/?q=테스트

- GET /api/support/faqs/?category=3&q=로그인





## 6. 로컬 이메일 발송 테스트 (Windows: MailHog 직접 설치)



기본은 콘솔 백엔드로 메일이 터미널에 출력됩니다. 실제 수신 UI로 확인하려면 MailHog 사용을 권장합니다.



- 빠른 요약

  - MailHog(Windows) 설치/실행
    - Chocolatey: `choco install mailhog` → `mailhog`
    - 또는 GitHub Releases에서 mailhog.exe 다운로드 후 실행
  - backend/.env을 SMTP 백엔드로 전환:
    - EMAIL_BACKEND=django.core.mail.backends.smtp.EmailBackend

    - EMAIL_HOST=localhost

    - EMAIL_PORT=1025

    - EMAIL_USE_TLS=False

    - EMAIL_USE_SSL=False

    - DEFAULT_FROM_EMAIL=no-reply@local.test

  - 관리 커맨드로 테스트 발송:

    - `uv run python manage.py send_test_email --to you@domain.tld`

  - MailHog UI: http://localhost:8025



자세한 설정/문제 해결은 docs/MAILHOG_SETUP.md 참고





## 7. VS Code에서 ruff/pyright 사용



개발 도구 설치:

- `uv sync --extra dev` (ruff, pyright, black 등 포함)



인터프리터 설정:

- VS Code → Python: Select Interpreter → 프로젝트의 `.venv` 선택(예: ANY-WAY/backend/.venv)



확장 프로그램(권장):

- Ruff (Microsoft)

- Pylance (Pyright 기반 타입 체크 엔진)



명령어:

- 린트: `uv run ruff check .`

- 포맷: `uv run ruff format .`

- 타입체크: `uv run pyright`



설정 파일:

- ruff: pyproject.toml [tool.ruff]

- pyright: pyrightconfig.json



Tip:

- 커밋 전 `uv run ruff check . && uv run ruff format .` 수행

- 경고 강도를 조정하려면 pyrightconfig.json의 report* 옵션 참고





## 8. 자주 묻는 질문(FAQ) / 트러블슈팅



Q1. SECRET_KEY 관련 에러가 납니다.

- backend/.env에 SECRET_KEY가 비어 있거나 누락된 경우입니다. 간단히 생성하여 넣어주세요:

  - uv run python -c "import secrets;print(secrets.token_urlsafe(50))"



Q2. 변경한 .env가 반영되지 않습니다.

- 개발 서버를 재시작하세요(runserver 프로세스 재기동).

- 파일 경로가 backend/.env가 맞는지 확인하세요.



Q3. 관리자 전용 API가 403입니다.

- 요청 계정이 is_staff=True인지 확인(슈퍼유저면 기본 True).

- JWT 토큰을 Authorization 헤더로 정상 전달했는지 확인하세요.



Q4. 첨부 업로드가 실패합니다.

- 파일 크기/개수/MIME 정책 위반 가능성. docs/SUPPORT_API_SPEC.md의 업로드 정책 확인.

- Postman에서 key 이름을 attachments[]로 설정했는지 확인.



Q5. 메일이 안 옵니다.

- 콘솔 백엔드인지, SMTP(MailHog) 백엔드인지 확인

- MailHog 프로세스가 동작 중인지 확인(새 PowerShell에서 `mailhog` 실행)
- EMAIL_HOST/PORT/TLS/SSL 설정 점검



Q6. CORS/호스트 에러가 납니다.

- 개발 환경에서는 ALLOWED_HOSTS를 .env에서 확장하세요(예: 로컬 IP/도메인 추가).





## 9. 유용한 명령 모음(uv run)



- 마이그레이션 만들기/적용

  - `uv run python manage.py makemigrations`

  - `uv run python manage.py migrate`

- 개발 서버 실행

  - `uv run python manage.py runserver 0.0.0.0:8000`

- 슈퍼유저 생성

  - `uv run python manage.py createsuperuser`

- Django 쉘

  - `uv run python manage.py shell`

- 테스트(기본 러너)

  - `uv run python manage.py test`

- 린트/포맷/타입체크

  - `uv run ruff check .`

  - `uv run ruff format .`

  - `uv run pyright`





## 10. 다음 읽을 거리



- docs/README_UV.md: uv/의존성 그룹(dev/postgres/redis 등) 및 품질도구 상세

- docs/SUPPORT_API_SPEC.md: Support 모듈 API 전체 명세 및 예시, 업로드 정책

- docs/MAILHOG_SETUP.md: MailHog 설치/연동/문제 해결 가이드





---



필요한 추가 가이드(예: 배포/운영 세팅, pre-commit 훅, CI 템플릿 등)가 있으면 요청해 주세요. 팀 워크플로에 맞춰 보완하겠습니다.

