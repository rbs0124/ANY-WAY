## ANY-WAY — feature/password-reset 작업 요약

작성일: 2025-11-09

목적: 학교 이메일 기반 비밀번호 재설정(인증코드 발송/검증/재전송/만료/비밀번호 변경) 및 계정 삭제(탈퇴) 플로우를 백엔드와 간단한 프론트 테스트(Bruno/Postman) 자동화용으로 구현하고, 로컬에서 실제 메일 캡처(MailHog)를 사용해 E2E 검증이 가능하도록 준비했습니다.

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

- `backend/bruno/anyway_bruno_scenario.yml` 및 `backend/bruno/anyway_postman_collection.json`
  - Bruno 및 Postman(Bruno Import 호환)용 E2E 시나리오/컬렉션 추가

- `backend/README_SMTP.md`, `backend/bruno/README_MAILHOG.md`
  - PowerShell / MailHog 연동 및 테스트 가이드 문서화


주요 엔드포인트(요약)
- POST /api/users/password/request/    — 바디: {email}
- POST /api/users/password/verify/     — 바디: {email, code}
- POST /api/users/password/resend/     — 바디: {email}
- POST /api/users/password/confirm/    — 바디: {email, new_password}
- POST /api/users/register/            — 바디: {email, password}
- POST /api/token/                     — 바디: {email, password} (JWT 발급)
- POST /api/users/account/delete/      — 인증 필요, 바디: {password} (soft delete)

테스트(로컬) 가이드
1. MailHog 실행
   - Docker: `docker run -d -p 1025:1025 -p 8025:8025 mailhog/mailhog`
   - Windows 바이너리 또는 Chocolatey로도 실행 가능 (문서 참조)
2. `backend/.env`에 SMTP를 MailHog로 설정 (127.0.0.1:1025)
3. 가상환경 활성화 및 의존성 설치: `pip install -r requirements.txt`
4. 마이그레이션 및 서버 실행
   - `python manage.py migrate`
   - `python manage.py runserver 0.0.0.0:8000`
5. (선택) 관리명령으로 SMTP 확인
   - `python manage.py send_test_email --to bruno_test@gs.anyang.ac.kr`
6. Bruno 또는 Postman 컬렉션으로 E2E 실행
   - Bruno: `backend/bruno/anyway_bruno_scenario.yml` 임포트
   - Postman: `backend/bruno/anyway_postman_collection.json` 임포트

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
- 이메일 발송: 개발환경에서는 MailHog(콘솔) 사용 권장. 실제 SMTP 사용 시 `backend/.env`에 크레덴셜을 넣되 절대 저장소에 커밋 금지
- 탈퇴 처리: 현재는 soft-delete(비활성화 + 이메일 변경) 전략을 사용. 서비스 정책 따라 게시물/미디어/로그 정리 정책 검토 필요
- 보안: ALLOWED_HOSTS, SECRET_KEY 환경변수화, 프로덕션 전용 이메일/스팸(발송량) 정책 검토 필요
- CI: Bruno 또는 Newman을 이용해 GitHub Actions에서 E2E 자동화 가능(선택 사항)

검증 체크리스트
- [ ] Register → expect 201
- [ ] Obtain Token → expect 200 + access/refresh
- [ ] Request Reset Code → expect 200
- [ ] MailHog에서 6자리 코드 추출
- [ ] Verify Code → expect 200
- [ ] Confirm New Password → expect 200
- [ ] Login With New Password → expect 200
- [ ] Account Delete → expect 200
- [ ] Login after delete → expect 400 (or auth failure)

문제가 발생하면
- 서버 로그(콘솔)와 Django 에러 로그 확인
- MailHog UI에서 원본 메일 내용 확인하여 코드 추출 정규식 조정
- Bruno/Postman에서 실패 응답(본문, status code)을 공유해 주세요. 바로 스크립트/컬렉션을 수정하겠습니다.

담당자 및 참고
- 브랜치: `feature/password-reset`
- 주요 파일: 위 '주요 변경사항(파일)' 섹션 참조

끝.
