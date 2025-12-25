## ANY-WAY — feature/password-reset 작업 요약

작성일: 2025-11-09


목적: User(회원 가입/로그인, 비밀번호 재설정, 계정 탈퇴)와 Support(공지, FAQ, 문의/첨부, 약관/정책)의 백엔드 기능을 구축하고, 단일 API 컬렉션으로 프론트가 손쉽게 테스트할 수 있도록 하며, Windows 환경에서 MailHog를 직접 설치해 로컬 이메일 흐름까지 검증할 수 있도록 정리했습니다.


주요 변경사항(파일)
- `backend/config/settings.py`
  - `python-dotenv`로 `backend/.env` 자동 로드 추가
  - `EMAIL_BACKEND` 등 이메일 관련 설정을 환경변수 기반으로 사용
  - DRF 및 SIMPLE_JWT 설정(기본 인증, 쓰로틀 등)

- `backend/users/serializers.py`
  - `EmailSerializer`, `VerifySerializer`, `ConfirmPasswordSerializer`, `UserRegistrationSerializer`, `AccountDeleteSerializer` 추가/정리

- `backend/users/views.py`
  - DRF `APIView` 기반으로 비밀번호 재설정 흐름(Request/Verify/Resend/Confirm) 리팩터링
  - `EmailTokenObtainPairSerializer`/`EmailTokenObtainPairView`로 이메일 기반 JWT 발급
  - `AccountDeleteView` 추가(비밀번호 확인 후 soft-delete 수행)

- `backend/users/urls.py`
  - 관련 엔드포인트 라우팅 추가 (password/*, register, account/delete)

- `backend/users/throttles.py` (존재할 경우)
  - 로그인 시도용 커스텀 쓰로틀(`LoginRateThrottle`) 적용 (email/IP 기반)

- `backend/.env` 및 `backend/.env.example`
  - SMTP 설정 예시 추가(개발시 MailHog 또는 실제 SMTP 사용 가능)

- `backend/users/management/commands/send_test_email.py`
  - 로컬 SMTP 설정 검증용 관리명령: `python manage.py send_test_email --to you@example.com`


- `backend/api/ANY-WAY(User, Support) API Testing.json`
  - 단일 Postman/Bruno 컬렉션으로 User/Support API 테스트 일원화



- `backend/docs/MAILHOG_SETUP.md`, `backend/docs/DEVELOPER_ONBOARDING.md`
  - Windows 직접 설치 기반 MailHog, 단일 컬렉션 사용, 로컬 실행/테스트 가이드 문서화




주요 엔드포인트(요약)

- User
  - POST /api/users/register/            — 바디: {email, password}

  - POST /api/token/                     — 바디: {email, password} (JWT 발급)

  - POST /api/token/refresh/             — 바디: {refresh} (JWT 갱신)
  - POST /api/users/password/request/    — 바디: {email}
  - POST /api/users/password/verify/     — 바디: {email, code}
  - POST /api/users/password/resend/     — 바디: {email}
  - POST /api/users/password/confirm/    — 바디: {email, new_password}
  - POST /api/users/account/delete/      — 인증 필요, 바디: {password} (soft delete)
- Support (Public)
  - GET /api/support/notices/
  - GET /api/support/notices/{id}/
  - GET /api/support/faqs/
  - GET /api/support/faqs/{id}/
  - GET /api/support/terms/current/
  - GET /api/support/terms/{type}/latest/
- Support (User)
  - POST /api/support/inquiries/ (multipart/form-data, attachments[])
  - GET /api/support/inquiries/mine/
  - GET /api/support/inquiries/mine/{id}/
- Support (Admin)
  - GET /api/support/admin/inquiries/
  - PATCH/PUT /api/support/admin/inquiries/{id}/
  - GET/POST /api/support/admin/notices/
  - GET/PATCH/PUT/DELETE /api/support/admin/notices/{id}/
  - GET/POST /api/support/admin/faqs/
  - GET/PATCH/PUT/DELETE /api/support/admin/faqs/{id}/
  - GET/POST /api/support/admin/terms/
  - GET/PATCH/PUT/DELETE /api/support/admin/terms/{id}/



테스트(로컬) 가이드

1. MailHog 실행 (Windows 직접 설치)

   - Chocolatey: `choco install mailhog` → 새 PowerShell에서 `mailhog` 실행
   - 또는 GitHub Releases에서 mailhog.exe 다운로드 후 실행
2. `backend/.env`에 SMTP를 MailHog로 설정 (localhost:1025)
   - EMAIL_BACKEND=django.core.mail.backends.smtp.EmailBackend
   - EMAIL_HOST=localhost
   - EMAIL_PORT=1025
   - EMAIL_USE_TLS=False, EMAIL_USE_SSL=False
   - DEFAULT_FROM_EMAIL=no-reply@local.test
3. 의존성 설치: `uv sync` (개발 도구 포함 시 `uv sync --extra dev`)
4. 마이그레이션 및 서버 실행
   - `uv run python manage.py migrate`
   - `uv run python manage.py runserver 0.0.0.0:8000`

5. (선택) 관리명령으로 SMTP 확인

   - `uv run python manage.py send_test_email --to bruno_test@gs.anyang.ac.kr`

6. API 컬렉션 임포트(단일)
   - Postman/Bruno: `backend/api/ANY-WAY(User, Support) API Testing.json` 임포트


MailHog API 샘플(JSON)
```json
{
  "total": 1,
  "items": [
    {
      "ID": "xxxxx",
      "From": "no-reply@gs.anyang.ac.kr",
      "To": ["bruno_test@gs.anyang.ac.kr"],
      "Content": { "Headers": { "Content-Type": ["text/plain; charset=utf-8"] }, "Body": "인증코드: 034512\n유효시간: 5분" },
      "Created": "2025-11-09T12:00:00Z"
    }
  ]
}
```

브라우저에서 `http://127.0.0.1:8025` 로 UI 확인, API는 `/api/v2/messages`에서 사용


주의사항 및 권장 추가 작업

- 이메일 발송: 개발환경에서는 MailHog(UI) 사용 권장. 실제 SMTP 사용 시 `backend/.env`에 크레덴셜을 넣되 절대 저장소에 커밋 금지

- Support 첨부 파일: 허용 MIME/크기/개수 정책을 준수 (docs/SUPPORT_API_SPEC.md 참고)
- API 컬렉션: 단일 컬렉션(`backend/api/ANY-WAY(User, Support) API Testing.json`)으로 관리, 팀 간 동일 버전 사용
- 보안: ALLOWED_HOSTS, SECRET_KEY 환경변수화, 프로덕션 전용 이메일/스팸(발송량) 정책 검토 필요

- CI: 필요 시 Postman/Newman 또는 Bruno 기반 E2E 자동화 도입



검증 체크리스트

- [ ] Register → expect 201

- [ ] Obtain Token → expect 200 + access/refresh

- [ ] Request Reset Code → expect 200

- [ ] MailHog에서 6자리 코드 확인
- [ ] Verify Code → expect 200

- [ ] Confirm New Password → expect 200

- [ ] Login With New Password → expect 200

- [ ] Account Delete → expect 200

- [ ] Notices list → expect 200 + results
- [ ] FAQs list(category/q) → expect 200 + filtered results
- [ ] Create Inquiry (multipart with attachments[]) → expect 201
- [ ] My Inquiries list/detail → expect 200
- [ ] Admin: Update Inquiry status/admin_reply → expect 200 + replied_at when first reply
- [ ] Terms current / latest(type) → expect 200


문제가 발생하면
- 서버 로그(콘솔)와 Django 에러 로그 확인
- MailHog UI에서 원본 메일 내용 확인하여 코드 추출 정규식 조정
- Bruno/Postman에서 실패 응답(본문, status code)을 공유해 주세요. 바로 스크립트/컬렉션을 수정하겠습니다.

담당자 및 참고
- 브랜치: `feature/password-reset`
- 주요 파일: 위 '주요 변경사항(파일)' 섹션 참조

끝.
