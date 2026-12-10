## ANY-WAY
대학생 택시 합승 매칭 플랫폼 (팀 프로젝트, 2025.09 ~ 2026.08)
- 담당: 채팅, 1/N 정산 백엔드 설계·구현 (Django)

---

# ANY-WAY

**안양대학교 택시팟(합승) 매칭 플랫폼**

안양대학교 재학생이 캠퍼스와 안양역 구간에서 택시를 함께 타기 위해 동행을 모집하고, 채팅·출발·N분의 1 정산까지 처리하는 크로스플랫폼(Expo iOS/Android/Web) 서비스입니다.

---

## 1. 프로젝트 개요

### 서비스 목적

ANY-WAY는 안양대학교 학생들이 반복적으로 이용하는 이동 구간(안양역 → 운동장, 안양역 → 수리관)에서 택시 동승을 쉽게 매칭할 수 있도록 합니다. 학교 이메일(`@gs.anyang.ac.kr`) 인증을 통과한 사용자만 가입할 수 있으며, JWT 기반 로그인 후 공고 작성·참여·채팅·정산이 하나의 앱 흐름으로 이어집니다.

### 핵심 동작 방식

**① 홈 — 택시팟 탐색·생성** (`frontend/app/(tabs)/index.tsx`)

- `DESTINATIONS = ["안양역 → 운동장", "안양역 → 수리관"]` 두 구간으로 공고를 필터링해 카드·리스트 UI에 표시합니다.
- `GET /api/posts/`로 모집 중인 공고를 조회하고, Socket.IO(`lib/home-socket.ts`)의 `room.created`/`room.deleted` 이벤트 수신 시 `DeviceEventEmitter`로 목록을 갱신합니다.
- 공고 작성 모달에서 목적지·AM/PM 탑승 시각·모집 인원(2~4명)·설명을 입력해 `POST /api/posts/create/`를 호출합니다. 성공 시 `chatroom_id`를 받아 `chat.tsx`로 이동합니다.

**② 매칭 — 공고 참여** (`backend/posts/views.py` → `PostJoinView`)

- `POST /api/posts/{id}/join/`에서 `@transaction.atomic`으로 중복 참여·정원(`max_members`)·공고 존재 여부를 검증합니다.
- `Participant` 생성과 동시에 연결된 `chatsettlement.ChatRoom`에 `ChatParticipant`를 등록하고, 시스템 메시지·Socket `chat.participants.updated` 이벤트를 발행합니다.
- 프론트는 참여 성공 후 `router.push("/chat")`으로 채팅방에 진입합니다.

**③ 채팅·출발** (`frontend/app/chat.tsx`, `backend/chatsettlement/`)

- 메시지는 `POST /api/chat/rooms/{id}/messages/`로 DB에 저장되고, Django가 Node Socket.IO 서버(`SOCKET_SERVER_URL/events`)로 `chat.message`를 브로드캐스트합니다.
- 호스트는 2인 이상일 때 `POST /api/chat/rooms/{id}/depart/`로 출발을 확정합니다.
- `GET /api/chat/rooms/active-departure/`와 `useRedirectToActiveDepartureRoom` 훅으로 앱 재진입 시 진행 중인 채팅방으로 자동 복귀합니다.

**④ 정산·입금 확인** (`backend/chatsettlement/services.py`)

- 호스트가 `settlement/start/`로 총 택시비를 입력하면 `calculate_per_user_amount()`로 1/N 금액이 계산됩니다.
- 참가자는 `settlement/upload-proof/`로 입금 증빙 이미지를 업로드하고, 호스트가 `settlement/confirm/`로 `SettlementShare`를 확인합니다.
- 전원 확인 시 `sync_posts_settlement_from_chat()`으로 `posts` 앱 정산 데이터에 동기화되고, `GET /api/posts/my-settlements/`에서 정산 내역 탭(`settlement_details.tsx`)에 표시됩니다.

**⑤ 인증·회원** (`frontend/context/AuthContext.tsx`, `backend/users/`)

- 로그인 시 `POST /api/users/login/`으로 JWT access/refresh를 발급받고 `expo-secure-store`에 저장합니다(긴 토큰은 청크 분할 저장).
- 회원가입은 이메일 인증코드 발송 → 검증 → 비밀번호·학번 입력 → 계좌 등록(`account.tsx`) 순서로 진행됩니다.

---

## 2. 기술 스택

> 이 프로젝트는 Expo Managed Workflow를 사용하며, 저장소에 `build.gradle` 파일은 포함되어 있지 않습니다. Android/iOS 빌드는 Expo 설정(`app.json`)과 EAS를 통해 관리합니다.

### 프론트엔드

| 분류 | 기술 | 근거 파일 |
|------|------|-----------|
| 런타임 | Expo SDK 54, React 19.1, React Native 0.81.4 | `frontend/package.json` |
| 언어 | TypeScript 5.9 | `frontend/package.json` |
| 라우팅 | Expo Router 6 (파일 기반) | `frontend/package.json`, `app/_layout.tsx` |
| HTTP | Axios 1.14 (`lib/api.ts`) + `fetch` | `frontend/package.json` |
| 인증 저장 | expo-secure-store, AsyncStorage | `context/AuthContext.tsx`, `lib/signup-draft.ts` |
| 실시간 | socket.io-client 4.8, socket.io (Node 릴레이) | `lib/home-socket.ts`, `socket-server.js` |
| UI | react-native-safe-area-context, react-native-svg, @expo/vector-icons | `package.json`, `components/` |
| 웹 | react-native-web, `expo start --web` | `package.json`, `app.json` |
| 마크다운 | react-native-markdown-display | `app/agreement.tsx`, `app/terms/[type].tsx` |
| 미디어 | expo-image, expo-image-picker, expo-clipboard | `app/chat.tsx`, `app/write_question.tsx` |

### 백엔드

| 분류 | 기술 | 근거 파일 |
|------|------|-----------|
| 프레임워크 | Django 5.2.7 | `backend/pyproject.toml` |
| API | Django REST Framework 3.15.2 | `backend/pyproject.toml` |
| 인증 | djangorestframework-simplejwt 5.3.1 | `config/settings.py` |
| API 문서 | drf-spectacular 0.27.2 | `INSTALLED_APPS` |
| 필터 | django-filter ≥25.2 | `posts/filters.py` |
| CORS | django-cors-headers 4.4.0 | `config/settings.py` |
| 이미지 | Pillow 11.0, django-cleanup 8.0 | `pyproject.toml` |
| 이메일 | CertifiSMTPEmailBackend (로컬 SMTP), Brevo HTTP API (Render, `users/http_email.py`) | `users/email_backend.py`, `users/http_email.py` |
| 비동기 | Celery 5.4, Redis 5.2 | `config/celery.py`, `requirements.txt` |
| HTTP 연동 | requests 2.32 | Socket 이벤트 브로드캐스트 |
| 환경 변수 | python-dotenv 1.0.1 | `config/settings.py` |

### 데이터베이스·인프라

| 분류 | 기술 |
|------|------|
| RDBMS | PostgreSQL (psycopg 3.x) |
| 메시지 브로커 | Redis (Celery broker/result backend) |
| 실시간 릴레이 | Node.js HTTP + Socket.IO (`frontend/socket-server.js`) |
| 패키지 관리 | uv + `pyproject.toml` / `requirements.txt` |
| Python 버전 | 3.13+ (`pyproject.toml`, `.python-version`) |

---

## 3. 시스템 아키텍처 및 디렉토리 구조

### 아키텍처 패턴

| 계층 | 패턴 | 설명 |
|------|------|------|
| 백엔드 | **Django 앱 단위 도메인 분리 + DRF View/ViewSet + 서비스 레이어** | 비즈니스 로직은 `chatsettlement/services.py`, `scheduler_services.py`에 집중 |
| 프론트엔드 | **Expo Router 화면 계층 + Context API + lib/hooks 유틸** | `AuthContext`가 인증·토큰·홈 소켓 연결을 담당 |
| 실시간 | **REST 영속화 + Node Socket.IO 릴레이** | Django는 WebSocket을 직접 제공하지 않고 HTTP `POST /events`로 이벤트 전달 |

### 시스템 구성도

```
┌──────────────────┐   REST (JWT Bearer)   ┌─────────────────────────┐
│  Expo Client     │◄─────────────────────►│  Django REST API :8000  │
│  (RN / Web)      │                       │  PostgreSQL             │
└────────┬─────────┘                       └────────────┬────────────┘
         │ Socket.IO client                              │ HTTP POST /events
         ▼                                               ▼
┌──────────────────┐                       ┌─────────────────────────┐
│ Node Socket.IO   │◄──────────────────────│  Django broadcast layer │
│ Server :3001     │                       │  (posts, chatsettlement)│
└──────────────────┘                       └─────────────────────────┘
                                                         ▲
                                             ┌───────────┴────────────┐
                                             │ Celery Beat + Redis    │
                                             │ (출발 알림·방 만료 처리) │
                                             └────────────────────────┘
```

### 디렉토리 트리

```
ANY-WAY/
├── README.md
├── frontend/                         # Expo React Native 클라이언트
│   ├── app/
│   │   ├── (tabs)/                   # 메인 탭 (홈·정산·고객센터·설정)
│   │   │   ├── index.tsx             # 택시팟 목록·생성
│   │   │   ├── settlement_details.tsx
│   │   │   ├── support_agent.tsx
│   │   │   └── settings.tsx
│   │   ├── password/                 # 비밀번호 찾기 서브 플로우
│   │   ├── terms/                      # 약관 상세
│   │   ├── chat.tsx                  # 채팅·정산 핵심 화면
│   │   ├── account.tsx               # 계좌 등록/변경
│   │   ├── register.tsx              # 회원가입 (이메일 인증)
│   │   ├── login.tsx
│   │   └── _layout.tsx               # 인증 가드·알림 훅
│   ├── components/                   # BottomMenuBar, BottomNextButton 등
│   ├── context/AuthContext.tsx       # JWT·SecureStore·토큰 갱신
│   ├── constants/                    # API URL, typography, 약관 데이터
│   ├── hooks/                        # useNotificationDeepLink 등
│   ├── lib/                          # api, home-socket, bank-account
│   ├── socket-server.js              # 개발용 Socket.IO 릴레이
│   ├── package.json
│   └── app.json                      # Expo SDK 54 설정
│
└── backend/                          # Django REST API
    ├── config/                       # settings, urls, celery, wsgi/asgi
    ├── users/                        # 인증·이메일·계좌·알림 설정
    ├── posts/                        # 택시팟 공고·참여·정산 내역 병합
    ├── chatsettlement/               # 채팅방·메시지·정산·스케줄러
    ├── notifications/                # 인앱 알림
    ├── support/                      # 공지·FAQ·문의·약관 API
    ├── settlements/                  # 레거시 정산 목록 API
    ├── docs/                         # DEVELOPER_ONBOARDING, API 가이드
    ├── api/integration/              # Postman 컬렉션
    ├── BRANCH_GUIDE.md               # 브랜치·협업 가이드
    ├── pyproject.toml
    ├── requirements.txt
    └── .env.example
```

---

## 4. 주요 기능

### 4.1 이메일 인증 기반 회원가입 및 예외 처리

**백엔드** (`backend/users/views.py`, `email_config.py`, `email_backend.py`)

| 단계 | 엔드포인트 | 처리 내용 |
|------|-----------|-----------|
| 인증코드 발송 | `POST /api/users/signup/email/` | `@gs.anyang.ac.kr` 도메인 검증, 중복 가입·10초 재발송 쿨다운(`RESEND_COOLDOWN_SECONDS`) 검사, 6자리 코드 생성 |
| 코드 검증 | `POST /api/users/signup/email/verify/` | 코드 일치·10분 만료(`CODE_EXPIRY_MINUTES`) 검증 |
| 최종 가입 | `POST /api/users/signup/` | 비밀번호 8~12자 검증, `EmailVerification.is_verified` 확인 후 `User` 생성 |

**예외 처리**

- `EmailNotConfiguredError`: SMTP 미설정 시 500 + "메일 서버 설정이 완료되지 않았습니다" 응답
- 발송 실패(`sent_count < 1`)·일반 예외: 500 + 로깅(`logger.exception`) 후 사용자 메시지 반환
- `DEBUG=True`이고 `EMAIL_HOST` 미설정 시 콘솔 백엔드 자동 전환 (`config/settings.py`)
- macOS SMTP SSL 오류 대응: `CertifiSMTPEmailBackend`가 `certifi` CA 번들 사용

**Render 스테이징 (Brevo HTTP)**

- Render 무료 Web Service는 SMTP 포트(25/465/587) 아웃바운드를 차단합니다. 로컬 PC에서 Gmail SMTP가 성공해도 Render API 회원가입에서는 실패할 수 있습니다.
- `BREVO_API_KEY`가 설정되면 `users/http_email.py`의 Brevo HTTPS API로 인증 메일을 발송합니다 (`uses_http_email()`).
- 환경 변수: `BREVO_API_KEY`, `BREVO_SENDER_EMAIL`, `DEFAULT_FROM_EMAIL`, `SITE_NAME` — 상세는 `backend/deploy/EMAIL-PUSH-SETUP.txt` §1-A.

**프론트엔드** (`register.tsx` → `account.tsx` → `registerSuccess.tsx`)

- 3단계 UI: 이메일 입력·인증코드·비밀번호+학번(`^\d{4}[A-Z]{1}\d{4}$`)
- 회원가입 draft는 `AsyncStorage`(`lib/signup-draft.ts`)에 임시 저장
- 계좌 등록 완료 후 `POST /api/users/signup/` 호출, 성공 시 `registerSuccess.tsx` → 로그인 화면

### 4.2 택시팟 매칭 로직

**공고 모델** (`backend/posts/models.py`)

- `Post`: `departure`, `destination`, `boarding_time`, `current_members`, `max_members`, `status`(OPEN/FULL/CLOSED)
- 공고 생성 시 `chatsettlement.ChatRoom`과 1:1 연결 (`chatroom` FK)
- `Participant`: `(post, user)` unique_together로 중복 참여 방지

**매칭 흐름**

1. 작성자가 공고 생성 → 본인이 OWNER로 `ChatParticipant` 등록
2. 참여자가 `join/` 호출 → 정원 미달 시 `Participant` + `ChatParticipant(MEMBER)` 생성
3. 정원 도달 시 `status = FULL`, 인원 카운트·시스템 메시지 갱신
4. Socket `room.created`/`room.deleted`로 홈 목록 실시간 반영

**프론트** (`(tabs)/index.tsx`)

- 가로 카드 캐러셀 + 구간별 세로 리스트 UI
- Pull-to-refresh, 참여/생성 후 채팅방 라우팅

### 4.3 정산 및 입금 확인 시스템

**정산 시작** (`start_settlement_service`)

- 호스트가 총액·참가자 ID 목록 전달 → `Settlement` + 참가자별 `SettlementShare` 생성
- `per_user_amount = total_amount // participant_count` (정수 나눗셈)
- 채팅에 결제 안내 시스템 메시지 발송 (`format_settlement_payment_message`)

**입금 증빙 업로드** (`upload_transfer_proof_service`)

- `@transaction.atomic` + `select_for_update()`로 동시 업로드 경쟁 조건 방지
- `SettlementShare.transfer_proof_image`에 Pillow로 저장, 상태 `TRANSFER_PROOF_UPLOADED`

**입금 확인** (`confirm_share_service`)

- 결제자(호스트)만 `share_id` 단위 확인 가능
- 전원 `CONFIRMED_BY_PAYER` 시 `finalize_settlement_if_all_payees_confirmed()` → 방 상태 `SETTLED`
- `sync_posts_settlement_from_chat()`으로 `posts.Settlement`/`SettlementParticipant` 동기화
- `create_settlement_histories_for_room()`으로 사용자별 `SettlementHistory` 스냅샷 생성

**프론트** (`chat.tsx`)

- 호스트: 정산 금액 입력·시작, 체크리스트에서 입금 확인
- 참가자: `expo-image-picker`로 증빙 업로드 (웹은 `FormData` + `Blob` 처리)
- 사이드 패널에 은행·계좌번호·예금주 표시 (`lib/bank-account.ts`)

### 4.4 회원 정보·알림

#### 회원 정보 관리

| 기능 | API | 화면 |
|------|-----|------|
| 비밀번호 찾기 | `password/request/` → `verify/` → `confirm/` | `password.tsx`, `password/Request·Verify·Confirm.tsx` |
| 비밀번호 변경 | `password/verify-current/` → `password/change/` | `password.tsx` (change 모드) |
| 계좌 변경 | `PATCH /api/users/settings/account/` | `account.tsx`, `settings.tsx` |
| 계정 탈퇴 | `POST /api/users/account/delete/` | `settings.tsx` + `delete_account_popup.tsx` |
| 로그아웃 | `AuthContext.logout()` (SecureStore 토큰 삭제) | `settings.tsx` + `logout_popup.tsx` |

비밀번호 변경은 `ChangePasswordSerializer`에서 현재 비밀번호·신규 비밀번호(8~12자)를 검증하고, `check_password()`로 현재 비밀번호 일치 여부를 확인합니다. 변경 완료 후 프론트는 설정 화면으로 복귀합니다.

#### 알림 (인앱 알림함 vs OS 푸시)

설정 탭(`settings.tsx`)에서 두 메뉴로 분리됩니다.

| 구분 | 앱 경로 | API·저장 |
|------|---------|----------|
| 인앱 알림함 | `[설정]` → `[알림함]` (`/notifications`) | `backend/notifications/` — 읽음·목록 |
| OS 푸시 마스터 | `[설정]` → `[푸쉬 알림 설정]` 상단 스위치 | `PATCH /api/users/settings/push/` (`is_push_enabled` → User.`bell_bool`) |
| OS 푸시 종류별 | 동일 화면 (`notification_settings.tsx`) | `GET/PATCH /api/users/notification-settings/` |

종류별 푸시 설정 (`notification_settings.tsx`):

| UI 라벨 | API 필드 | 발송 트리거 예 |
|---------|----------|----------------|
| 공고 참여/이탈 알림 | `allow_joins_leaves` | 공고 참가·퇴장 |
| 채팅 메시지 알림 | `allow_chat_messages` | 채팅 메시지 수신 |
| 정산 알림 | `allow_payment` | 정산 시작·입금 확인 |
| 출발 알림 | `allow_departure` | 출발 확정 |
| 공지·문의 알림 | `allow_system` | 고객센터 공지·문의 답변 |

- 마스터 스위치 OFF 시 종류별 토글은 비활성화됩니다. ON 시 OS 알림 권한 요청 후 Expo Push 토큰이 백엔드에 등록됩니다.
- Expo Go / `npm run start`(로컬 API)에서는 푸시 토큰 등록이 제한될 수 있습니다. **OS 푸시 검증은 EAS preview APK** 기준으로 진행합니다 → `backend/deploy/EMAIL-PUSH-SETUP.txt` §2.
- Render 스테이징에는 Celery Beat가 없어 **스케줄 기반 출발 리마인드**는 동작하지 않습니다. 채팅·정산·참여 등 **이벤트 기반 알림**은 API 처리 시 즉시 발송됩니다.

---

## 5. 협업 및 버전 관리

### GitHub 저장소

- 원격: `git@github.com:Youkwol/ANY-WAY.git`
- 기본 브랜치: `main` (`origin/HEAD` → `origin/main`)

### 브랜치 전략

`backend/BRANCH_GUIDE.md`에 정의된 **Git Flow 변형 전략**을 사용합니다.

| 브랜치 | 역할 |
|--------|------|
| `main` | 배포·안정 기준 브랜치 |
| `develop` | 통합 개발 브랜치 (현재 활성 개발 라인) |
| `feature/*` | 기능 단위 개발 브랜치 |

실제 원격에 존재하는 `feature/` 브랜치 예시:

- `feature/authentication`, `feature/login`, `feature/user-management`
- `feature/main-app-features`, `feature/post`, `feature/post-participation`
- `feature/chat-settlement-rbs01`, `feature/settlements`
- `feature/notifications`, `feature/notification-settings`, `feature/notification-logic`
- `feature/customer-support`, `feature/frontend-development`

### 협업 워크플로우 (`BRANCH_GUIDE.md` 기준)

1. `develop`에서 최신 코드를 pull
2. `feature/기능명-세부내용` 브랜치 생성 후 작업
3. 의미 있는 커밋 메시지로 commit·push
4. GitHub Pull Request 생성 → 코드 리뷰 → PL 승인 후 `develop`에 merge

**금지 사항**: `develop`에 직접 커밋, 타인 브랜치에 직접 push, 충돌 미해결 merge, 테스트 없는 PR

### 커밋 컨벤션

저장소 커밋 히스토리에 **Conventional Commits**와 **한글 설명형** 메시지가 혼용됩니다.

| 접두사 | 용도 | 실제 예시 |
|--------|------|-----------|
| `feat:` | 새 기능 | `feat: 환영 문구 제거`, `feat: 회원탈퇴 연결` |
| `fix:` | 버그 수정 | `fix: 인증·채팅 버그 수정 및 공고/계정 UI 개선` |
| (설명형) | UI·세부 수정 | `채팅방 ui 수정`, `출발 이후 채팅방 이탈 방지` |

최근 통합 커밋 예시:

```
fix: 정산 동기화 버그 수정 및 알림·이메일·웹 UI 전반 개선
```

### 코드 품질 도구

| 도구 | 용도 | 실행 |
|------|------|------|
| ruff | 린트·포맷 | `uv run ruff check .` / `uv run ruff format .` |
| pyright | 타입 체크 | `uv run pyright` |
| eslint | 프론트 린트 | `npm run lint` (frontend) |

CI 파이프라인(`.github/workflows`)은 저장소에 구성되어 있지 않습니다.

---

## 6. 로컬 실행 가이드

> 팀 스테이징(Render + Android APK)은 **§7** 및 `backend/deploy/SETUP-RENDER.txt`를 참고하세요. 아래는 로컬 PC에서 백엔드·프론트를 직접 띄우는 방법입니다.

### 사전 요구사항

- Node.js 18+
- Python 3.13+ (`backend/pyproject.toml`)
- PostgreSQL 14+
- Redis (Celery 스케줄러 사용 시)
- Docker (MailHog 이메일 테스트, 선택)

### Step 1 — 저장소 Clone

```bash
git clone git@github.com:Youkwol/ANY-WAY.git
cd ANY-WAY
git checkout develop
```

### Step 2 — 백엔드 의존성 설치

```bash
cd backend

# uv (권장)
curl -LsSf https://astral.sh/uv/install.sh | sh
uv sync --extra dev --extra celery

# 또는 pip
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
pip install django-filter>=25.2 certifi>=2024.8.30
```

### Step 3 — PostgreSQL 및 환경 변수

```bash
psql -U postgres -c "CREATE DATABASE anyway;"

cp .env.example .env
```

`.env` 필수 항목:

```env
DB_NAME=anyway
DB_USER=postgres
DB_PASSWORD=your_db_password
DB_HOST=127.0.0.1
DB_PORT=5432

JWT_ACCESS_TOKEN_LIFETIME=60
JWT_REFRESH_TOKEN_LIFETIME=7

EMAIL_BACKEND=users.email_backend.CertifiSMTPEmailBackend
EMAIL_HOST=localhost
EMAIL_PORT=1025
EMAIL_USE_TLS=False
EMAIL_USE_SSL=False
DEFAULT_FROM_EMAIL=ANY-WAY <no-reply@local.test>
SITE_NAME=ANY-WAY

SOCKET_SERVER_URL=http://127.0.0.1:3001
CELERY_BROKER_URL=redis://127.0.0.1:6379/0
CELERY_RESULT_BACKEND=redis://127.0.0.1:6379/0
```

macOS SMTP SSL 인증서 설치 (Gmail SMTP 사용 시):

```bash
/Applications/Python\ 3.13/Install\ Certificates.command
```

### Step 4 — DB 마이그레이션 및 Django 서버

```bash
uv run python manage.py migrate
uv run python manage.py runserver 0.0.0.0:8000
```

API 확인: http://localhost:8000/api/

### Step 5 — Celery (출발 알림·방 만료, 선택)

```bash
# 터미널 A
uv run celery -A config worker -l info

# 터미널 B
uv run celery -A config beat -l info
```

### Step 6 — MailHog (이메일 인증 테스트, 선택)

```bash
docker run -d --name mailhog -p 1025:1025 -p 8025:8025 mailhog/mailhog:latest
```

MailHog UI: http://localhost:8025

### Step 7 — 프론트엔드 설치

```bash
cd frontend
npm install
```

### Step 8 — Socket.IO 릴레이 서버

```bash
cd frontend
npm run socket-server
```

기본 포트: 3001 (`socket-server.js`)

### Step 9 — Expo Web 실행

```bash
cd frontend
npm run web
```

또는:

```bash
npx expo start --web
```

브라우저: http://localhost:8081

개발 모드 API 주소 (`frontend/constants/api.ts`, 기본):

- REST: `http://localhost:8000/api`
- Socket: `http://localhost:3001`

Render API에 연결해 핫 리로드 개발 (`USE_RENDER_API=1`, `frontend/.env.render`):

```bash
npm run start:render       # 실기기/에뮬레이터
npm run start:render:web   # 웹
```

→ 팀 스테이징 배포는 **§7** 참고.

### 전체 실행 체크리스트

| # | 터미널 | 명령 | 포트 |
|---|--------|------|------|
| 1 | backend | `uv run python manage.py runserver 0.0.0.0:8000` | 8000 |
| 2 | frontend | `npm run socket-server` | 3001 |
| 3 | frontend | `npm run web` | 8081 |
| 4 (선택) | backend | Celery worker + beat | — |
| 5 (선택) | docker | MailHog | 1025/8025 |

### API 테스트

Postman 컬렉션: `backend/api/integration/ANY-WAY.postman_collection.json`

JWT 발급:

```bash
curl -X POST http://localhost:8000/api/token/ \
  -H "Content-Type: application/json" \
  -d '{"email":"you@gs.anyang.ac.kr","password":"your_password"}'
```

---

## 7. 팀 스테이징 배포 (Render + Android APK)

로컬 PC 없이 팀원이 **Android 실기기**에서 테스트할 때 사용합니다. 상세 절차는 배포 가이드에 정리되어 있습니다.

| 문서 | 내용 |
|------|------|
| `backend/deploy/SETUP-RENDER.txt` | Render Blueprint, APK 빌드, 개발 워크플로 |
| `backend/deploy/EMAIL-PUSH-SETUP.txt` | Brevo 이메일, FCM V1, `send_test_push` |

### 구성

| 리소스 | 역할 | 설정 파일 |
|--------|------|-----------|
| anyway-api | Django REST API | `render.yaml` |
| anyway-socket | Socket.IO 릴레이 | `backend/deploy/socket/` |
| anyway-db | PostgreSQL (무료 30일) | `render.yaml` |
| EAS preview APK | Android 내부 배포 | `frontend/eas.json` `preview` env |

### 배포 요약

1. GitHub push → Render Dashboard **New → Blueprint** → 저장소 선택
2. `https://anyway-api-xxxx.onrender.com/api/health/` → `{"status":"ok"}` 확인
3. `frontend/eas.json`의 `preview`·`development` env에 실제 API/Socket URL 입력
4. Render `anyway-api`에 **Brevo** 환경 변수 설정 후 재배포 (`BREVO_API_KEY`, `BREVO_SENDER_EMAIL` 등)
5. `cd frontend && npm run build:preview` → expo.dev Builds APK 링크 팀 공유

### 개발 vs APK — 언제 무엇을 쓸까

| 목적 | 방법 | API 연결 |
|------|------|----------|
| 로컬 백엔드 + 핫 리로드 | `npm run start` / `npm run web` | `localhost:8000` |
| Render 백엔드 + 핫 리로드 | `npm run start:render` | Render URL (`.env.render`) |
| 팀원 실기기·OS 푸시 테스트 | preview APK (재빌드는 네이티브/FCM/env 변경 시) | `eas.json`에 bake-in |

UI·API 로직 변경은 **`start:render`로 충분**합니다. **FCM 자격증명·`eas.json` env·네이티브 설정** 변경 시에만 APK를 다시 빌드하세요.

### Render 무료 티어 주의

- 15분 미사용 시 슬립 → 첫 요청 30~60초 대기
- Postgres 무료 DB는 생성 후 30일 만료
- Celery worker/beat **미포함** → Beat 의존 알림(출발 예약 리마인드 등)은 스테이징에서 비활성
- 테스트 종료 후 Render에서 Suspend 권장

---

## 참고 문서

| 문서 | 경로 |
|------|------|
| Render 팀 스테이징 | `backend/deploy/SETUP-RENDER.txt` |
| 이메일(Brevo)·OS 푸시(FCM) | `backend/deploy/EMAIL-PUSH-SETUP.txt` |
| 백엔드 온보딩 | `backend/docs/DEVELOPER_ONBOARDING.md` |
| 브랜치·협업 가이드 | `backend/BRANCH_GUIDE.md` |
| Support API 명세 | `backend/docs/SUPPORT_API_SPEC.md` |
| MailHog 설정 (로컬) | `backend/docs/MAILHOG_SETUP.md` |
| uv 사용법 | `backend/docs/UV.md` |

---

**Goorm Project Team — ANY-WAY**
