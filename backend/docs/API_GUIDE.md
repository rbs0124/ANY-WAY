# ANY-WAY Backend — Consolidated API Guide (User + Support)

이 문서는 프론트엔드 팀이 단일 API 컬렉션을 사용해 User/Support 전반의 엔드포인트를 쉽게 테스트할 수 있도록 정리한 가이드입니다. 실무 테스트는 컬렉션 파일을 임포트해 진행하고, 필요한 경우 JWT 인증 토큰을 발급하여 Authorization 헤더에 포함하세요.

참고 문서:
- docs/DEVELOPER_ONBOARDING.md
- docs/SUPPORT_API_SPEC.md
- docs/MAILHOG_SETUP.md
- docs/README_UV.md

단일 API 컬렉션:
- ANY-WAY/backend/api/ANY-WAY(User, Support) API Testing.json
  - Postman 또는 Bruno에서 Import 해 사용


## 1) 테스트 준비

- Base URL
  - 로컬 개발 서버: http://localhost:8000
- 인증
  - 토큰 발급: POST /api/token/  (body: {"email","password"})
  - 토큰 갱신: POST /api/token/refresh/  (body: {"refresh"})
  - 요청 시 헤더에 Authorization: Bearer <access_token>
- 권한
  - Public: 누구나 접근
  - User: JWT 인증 필요 (Authorization 헤더)
  - Admin: JWT + Django User is_staff=True 필요 (슈퍼유저 또는 스태프 계정)
- 페이지네이션(공통)
  - PageNumberPagination, 기본 page_size=20
  - 응답 구조: { "count": number, "next": url|null, "previous": url|null, "results": [...] }
  - 요청 파라미터: ?page=1,2,...
- 컬렉션 사용 팁
  - 환경 변수(base_url, access_token)를 설정해 두면 엔드포인트 전반에 재사용 가능
  - User → 토큰 발급 성공 후 access_token에 복사 → 이후 보호된 엔드포인트에 적용


## 2) User API

요약
- 회원가입
- 로그인(JWT 발급/갱신)
- 비밀번호 재설정(인증코드 요청/검증/재발송/확정)
- 계정 탈퇴(soft-delete)

엔드포인트
- POST /api/users/register/
  - body: {"email": "student@gs.anyang.ac.kr", "password": "pass1234"}
  - resp: 201 Created, {"detail": "...", "email": "..."}
- POST /api/token/
  - body: {"email": "student@gs.anyang.ac.kr", "password": "pass1234"}
  - resp: 200 OK, {"access": "...", "refresh": "..."}
- POST /api/token/refresh/
  - body: {"refresh": "<refresh_token>"}
  - resp: 200 OK, {"access": "..."}
- POST /api/users/password/request/
  - body: {"email": "student@gs.anyang.ac.kr"}
  - resp: 200 OK, {"detail": "인증코드를 발송했습니다."}
  - 비고: 존재하지 않는 이메일에도 동일 메시지로 응답 (정보 노출 방지)
  - 제약: 학교 이메일 도메인(@gs.anyang.ac.kr)만 허용
- POST /api/users/password/verify/
  - body: {"email": "student@gs.anyang.ac.kr", "code": "123456"}
  - resp: 200 OK, {"detail": "인증이 완료되었습니다."}
  - 정책: 코드 유효 시간 5분, 최대 시도 5회 초과 시 무효화
- POST /api/users/password/resend/
  - body: {"email": "student@gs.anyang.ac.kr"}
  - resp: 200 OK, {"detail": "인증코드를 재발송했습니다."}
  - 정책: 재발송 쿨다운 10초
- POST /api/users/password/confirm/
  - body: {"email": "student@gs.anyang.ac.kr", "new_password": "newpass1234"}
  - resp: 200 OK, {"detail": "비밀번호 재설정 완료"}
  - 정책: verified=True이면서 used=False인 가장 최근 코드만 허용
- POST /api/users/account/delete/  (User)
  - 헤더: Authorization: Bearer <access_token>
  - body: {"password": "현재비밀번호"}
  - resp: 200 OK, {"detail": "탈퇴가 완료되었습니다."}
  - 동작: soft-delete (is_active=False, unusable password, 이메일 변경)

오류 응답(예)
- 400: {"detail": "학교 이메일(@gs.anyang.ac.kr)을 입력해주세요."}
- 400: {"detail": "인증코드가 올바르지 않거나 만료되었습니다."}
- 400: {"detail": "비밀번호가 올바르지 않습니다."}
- 401: {"detail": "Authentication credentials were not provided."}
- 403: {"detail": "You do not have permission to perform this action."}


## 3) Support API

도메인
- Notices(공지), FAQs, Inquiries(문의/첨부), Terms/Policies(약관/정책)

검색/필터 공통
- q: 부분 문자열 검색 (공지: 제목/내용, FAQ: 질문/답변, 문의: 제목/내용/관리자에서 이메일 포함)
- FAQ: category=<id>
- Admin Inquiries: status=NEW|IN_PROGRESS|ANSWERED|CLOSED
- Admin Terms: type=SERVICE|PRIVACY|YOUTH|OPERATION|PERSONAL_INFO_AGREE

첨부 업로드 정책(Inquiry)
- 필드: attachments[] (multipart/form-data, 여러 파일)
- 개수: 최대 10개
- 크기: 파일당 최대 20MB
- 허용 MIME: image/png, image/jpeg, application/pdf, text/plain
- 서버는 가능하면 내용 기반 MIME 확인을 시도(python-magic), 실패 시 확장자 기반 추론

A. Public
- GET /api/support/notices/
  - 쿼리: ?q=검색어
  - resp: 200, is_active=True 목록, pinned 우선 + published_at 내림차순
- GET /api/support/notices/{id}/
  - resp: 200, is_active=True 상세
- GET /api/support/faqs/
  - 쿼리: ?category=<id>&q=검색어
  - resp: 200, is_active=True 목록, category/order 기준 정렬
- GET /api/support/faqs/{id}/
  - resp: 200, is_active=True 상세
- GET /api/support/terms/current/
  - resp: 200, is_current=True인 약관/정책 목록
- GET /api/support/terms/{type}/latest/
  - path: {type} = SERVICE|PRIVACY|YOUTH|OPERATION|PERSONAL_INFO_AGREE
  - resp: 200, 해당 타입의 최신 버전

B. User (인증 필요)
- POST /api/support/inquiries/
  - 헤더: Authorization: Bearer <access_token>
  - Content-Type: multipart/form-data
  - body(form-data):
    - title: 텍스트
    - content: 텍스트
    - attachments[]: 파일(복수개 가능)
  - resp: 201 Created, 생성된 문의 + 첨부 메타
- GET /api/support/inquiries/mine/
  - 헤더: Authorization: Bearer <access_token>
  - 쿼리: ?q=검색어 (제목/내용)
  - resp: 200, 내가 작성한 문의 목록(최신순)
- GET /api/support/inquiries/mine/{id}/
  - 헤더: Authorization: Bearer <access_token>
  - resp: 200, 내 문의 상세 + 첨부

C. Admin (is_staff 필요)
- GET /api/support/admin/inquiries/
  - 헤더: Authorization: Bearer <access_token>
  - 쿼리: ?status=...&q=검색어
  - resp: 200, 전체 문의 목록(최신순)
- PATCH/PUT /api/support/admin/inquiries/{id}/
  - 헤더: Authorization: Bearer <access_token>
  - body 예: {"status": "IN_PROGRESS"} 또는 {"admin_reply": "답변"} 등
  - 규칙: admin_reply 최초 입력 시 replied_at 자동 설정, NEW/IN_PROGRESS면 ANSWERED로 승격
- GET/POST /api/support/admin/notices/
  - 헤더: Authorization: Bearer <access_token>
  - 쿼리: ?q=검색어
- GET/PATCH/PUT/DELETE /api/support/admin/notices/{id}/
- GET/POST /api/support/admin/faqs/
  - 헤더: Authorization: Bearer <access_token>
  - 쿼리: ?category=<id>&q=검색어
- GET/PATCH/PUT/DELETE /api/support/admin/faqs/{id}/
- GET/POST /api/support/admin/terms/
  - 헤더: Authorization: Bearer <access_token>
  - 쿼리: ?type=SERVICE|PRIVACY|YOUTH|OPERATION|PERSONAL_INFO_AGREE
- GET/PATCH/PUT/DELETE /api/support/admin/terms/{id}/


## 4) 컬렉션 사용 가이드 (단일 파일 기준)

- 위치: ANY-WAY/backend/api/ANY-WAY(User, Support) API Testing.json
- Import
  - Postman: File → Import → JSON 파일 선택
  - Bruno: New Workspace → Import Collection → Postman JSON 선택
- 환경 변수(예시)
  - base_url = http://localhost:8000
  - access_token = 로그인 후 받은 access 토큰
- 권장 순서
  1) POST /api/users/register/ (필요 시)
  2) POST /api/token/ → access_token 확보
  3) Support Public 엔드포인트로 목록/상세 확인
  4) Support User(Inquiries) 테스트: Authorization 헤더 세팅 후 생성/목록/상세
  5) Admin 엔드포인트는 is_staff 계정으로 토큰 발급 후 테스트


## 5) 예시 요청/응답 (요약)

- 토큰 발급
    요청: POST /api/token/
    body: {"email":"you@example.com","password":"your_password"}
    응답: {"access":"...","refresh":"..."}

- 문의 생성 (multipart/form-data)
    요청: POST /api/support/inquiries/
    헤더: Authorization: Bearer <access_token>
    form-data:
      - title: "로그인 오류 문의"
      - content: "모바일에서 500 에러 발생"
      - attachments[]: file1.png
      - attachments[]: capture.pdf
    응답: 201 Created + 생성 리소스

- 공지 목록 검색
    요청: GET /api/support/notices/?q=테스트
    응답: 200 OK, {count,next,previous,results:[...]}

오류(공통 예시)
- 400: 입력값 오류, 검증 실패
- 401: 인증 필요
- 403: 권한 부족(is_staff 아님)
- 404: 리소스 없음


## 6) 테스트 체크리스트

- [ ] Register → 201
- [ ] Obtain Token → 200 + access/refresh
- [ ] Notices List/Search → 200 + results
- [ ] FAQs List (category/q) → 200 + filtered results
- [ ] Create Inquiry (multipart, attachments[]) → 201 + attachments 메타
- [ ] My Inquiries List/Detail → 200
- [ ] Admin: Inquiries status/admin_reply 업데이트 → 200 + replied_at(최초 답변)
- [ ] Terms current / latest(type) → 200
- [ ] Password Reset: request → verify → confirm → login with new → 200
- [ ] Account Delete → 200 (이후 로그인 실패 확인)


## 7) 추가 참고 및 팁

- 비밀번호 재설정 플로우는 학교 이메일(@gs.anyang.ac.kr)만 허용합니다.
- 로컬 개발에서 이메일은 기본 콘솔 백엔드에 출력됩니다. UI로 확인하려면 MailHog를 Windows에 설치해 SMTP 백엔드로 전환하세요. (docs/MAILHOG_SETUP.md)
- 페이지네이션이 있는 목록 응답은 results 배열만 파싱하지 말고 count/next/previous도 함께 고려해 무한스크롤/페이지 이동을 구현하세요.
- Admin API는 is_staff 권한이 필요한 점에 유의하세요. (슈퍼유저에서 테스트 권장)

끝.