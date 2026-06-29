# MailHog 로컬 이메일 테스트 가이드

이 문서는 ANY-WAY 백엔드(Django) 개발 환경에서 MailHog를 사용해 이메일 발송을 로컬에서 안전하게 테스트하는 방법을 정리합니다. MailHog는 SMTP 서버(수신 전용) + 웹 UI(수신함)를 제공하여 실제 이메일 발송 없이도 발송 내용을 검증할 수 있습니다.

- SMTP 포트: 1025 (수신)
- 웹 UI 포트: 8025 (브라우저에서 메일 확인)


## 1) 설치/실행


권장: Windows에 MailHog를 직접 설치해 실행합니다. (현재 프로젝트에서는 Docker를 사용하지 않습니다)



- Windows (Chocolatey, 권장)
  - 설치: choco install mailhog
  - 실행: mailhog
  - 설치 후 새 PowerShell에서 mailhog 명령 인식 확인

- Windows (바이너리 직접 실행)
  - GitHub Releases에서 Windows용 MailHog 바이너리를 다운로드하여 mailhog.exe 실행
  - https://github.com/mailhog/MailHog/releases

- macOS (Homebrew)
  - 설치: brew install mailhog
  - 실행: mailhog
  - 기본 포트는 동일(1025/8025)

- Linux
  - 배포판 패키지 또는 MailHog 바이너리를 받아 실행



## 2) Django와 연동(.env 설정)

프로젝트는 backend/config/settings.py에서 BASE_DIR/.env를 자동으로 읽습니다. 즉, 환경 변수 파일 경로는 backend/.env 입니다.

로컬에서 MailHog를 사용하려면 backend/.env 파일에 다음을 추가하세요:

- EMAIL_BACKEND=django.core.mail.backends.smtp.EmailBackend
- EMAIL_HOST=localhost
- EMAIL_PORT=1025
- EMAIL_USE_TLS=False
- EMAIL_USE_SSL=False
- DEFAULT_FROM_EMAIL=no-reply@local.test
- SITE_NAME=ANY-WAY (선택)

주의:
- EMAIL_BACKEND가 console 백엔드로 설정되어 있으면(기본값) 메일이 콘솔에만 출력되고, MailHog로 전달되지 않습니다. 반드시 SMTP 백엔드로 전환하세요.
- .env 파일을 수정한 뒤에는 개발 서버를 재시작하여 설정이 반영되도록 하세요.


## 3) 실행 순서(요약)

1. MailHog 실행
   - Docker: docker run -d --name mailhog -p 1025:1025 -p 8025:8025 mailhog/mailhog:latest

2. backend/.env 설정 확인/추가
   - EMAIL_BACKEND=django.core.mail.backends.smtp.EmailBackend
   - EMAIL_HOST=localhost
   - EMAIL_PORT=1025
   - EMAIL_USE_TLS=False
   - EMAIL_USE_SSL=False
   - DEFAULT_FROM_EMAIL=no-reply@local.test

3. Django 개발 서버 재시작
   - uv run python manage.py runserver 0.0.0.0:8000

4. 테스트 메일 발송 (관리 커맨드)
   - uv run python manage.py send_test_email --to you@domain.tld

5. MailHog 웹 UI에서 확인
   - 브라우저로 http://localhost:8025 접속
   - 수신함에서 방금 보낸 메일을 확인 (본문/헤더/첨부 확인 가능)


## 4) 수신함(Web UI) 사용 팁

- 주소: http://localhost:8025
- 목록에서 메일을 클릭하면:
  - HTML / Plain 텍스트 미리보기
  - 전체 헤더 보기
  - 첨부 파일 다운로드
- 검색/필터: 상단 검색창에서 제목/본문 일부 검색 가능


## 5) Postman / 기능 테스트와의 연계

- 인증/회원 관련 API 또는 문의 처리 등에서 실제 메일 발송 로직을 테스트해야 하는 경우:
  - backend/.env에서 SMTP 백엔드(MailHog) 사용 중인지 먼저 확인합니다.
  - Postman으로 API를 호출하여 시스템이 메일을 발송하도록 유도합니다.
  - MailHog UI에서 수신 결과를 확인합니다.
- 단순 SMTP 연결 확인은 제공된 관리 커맨드로 충분합니다:
  - uv run python manage.py send_test_email --to you@domain.tld


## 6) 자주 하는 실수 체크리스트

- 메일이 MailHog에서 보이지 않음
  - EMAIL_BACKEND가 console 백엔드로 남아있지 않은지 확인
  - EMAIL_HOST/PORT가 localhost:1025인지 확인
  - TLS/SSL 옵션이 꺼져 있는지 확인 (False)
  - .env 파일 수정 후 runserver를 재시작했는지 확인
  - Docker MailHog 컨테이너가 정상 동작 중인지 확인(docker ps)
  - 방화벽/포트 충돌 여부 확인(다른 서비스가 1025/8025 사용 중인지)

- 인증 오류/연결 실패
  - MailHog는 인증이 필요 없습니다. 이메일/비밀번호를 설정하면 실패합니다.
  - EMAIL_HOST_USER/EMAIL_HOST_PASSWORD는 비워두세요.

- .env가 로드되지 않음
  - 파일 위치가 backend/.env 맞는지 확인
  - 잘못된 키 이름(오타) 여부 확인


## 7) 권장 워크플로우

- 기본은 console 백엔드로 개발, 이메일 UI 확인이 필요할 때만 MailHog로 전환
  - console 백엔드: EMAIL_BACKEND=django.core.mail.backends.console.EmailBackend
  - MailHog 전환: EMAIL_BACKEND=django.core.mail.backends.smtp.EmailBackend (+ 위 SMTP 설정)
- 팀원 간 일관성:
  - 이 문서의 .env 샘플 키를 공통 표준으로 사용
  - README_UV.md에 따라 uv sync --extra dev로 도구 설치를 통일


## 8) 참고/부록

- 포트 커스터마이징(선택)
  - docker run -d --name mailhog -p 2525:1025 -p 18025:8025 mailhog/mailhog:latest
  - 이 경우 EMAIL_PORT=2525, UI는 http://localhost:18025

- 컨테이너 로그 보기
  - docker logs -f mailhog

- 정리/삭제
  - docker stop mailhog && docker rm mailhog


## 9) 요약

- 로컬 이메일 테스트는 MailHog가 가장 간단하고 안전합니다.
- backend/.env에서 SMTP 백엔드로 전환해야 MailHog로 메일이 전달됩니다.
- 테스트는 관리 커맨드(send_test_email) 또는 실제 API 호출로 수행하고, 결과는 http://localhost:8025 에서 확인합니다.