# Customer Support & User Management DB 설계

**브랜치**: `feature/customer-support`  
**데이터베이스**: PostgreSQL  

---

## 1. User Management (사용자 관리)

### 1.1 비밀번호 초기화

#### 테이블: `password_reset_tokens`

| 논리적 | 물리적 | 타입 | NULL 허용 | 기본값 | 키/인덱스 | 비고 |
|--------|--------|------|-----------|--------|-----------|------|
| ID | `id` | `BIGSERIAL` | NOT NULL | AUTO | PRIMARY KEY | 고유 식별자 |
| 사용자 ID | `user_id` | `BIGINT` | NOT NULL | - | FK, INDEX | users.id 참조 |
| 이메일 | `email` | `VARCHAR(255)` | NOT NULL | - | INDEX | 요청한 이메일 |
| 토큰 | `token` | `VARCHAR(255)` | NOT NULL | - | UNIQUE INDEX | 고유 토큰 |
| 인증코드 | `code` | `VARCHAR(6)` | NOT NULL | - | - | 6자리 숫자 |
| 검증 완료 여부 | `verified` | `BOOLEAN` | NOT NULL | `FALSE` | - | 사용자가 코드를 입력해 검증이 완료되었는지 여부 |
| 사용 완료 여부 | `used` | `BOOLEAN` | NOT NULL | `FALSE` | - | 해당 코드로 비밀번호 재설정이 완료되어 사용된 여부 |
| 시도 횟수 | `attempts` | `INTEGER` | NOT NULL | `0` | - | 잘못된 인증코드 입력 시 카운트(무차별 대입 방지용) |
| 만료 시간 | `expires_at` | `TIMESTAMP` | NOT NULL | - | INDEX | 토큰 만료 시간 |
| 생성 시간 | `created_at` | `TIMESTAMP` | NOT NULL | `NOW()` | - | 생성 시간 |
| 수정 시간 | `updated_at` | `TIMESTAMP` | NOT NULL | `NOW()` | - | 마지막 수정 시간 |

### 1.2 회원 탈퇴

#### 기존 테이블 수정: `users`

| 논리적 | 물리적 | 타입 | NULL 허용 | 기본값 | 키/인덱스 | 비고 |
|--------|--------|------|-----------|--------|-----------|------|
| 탈퇴 요청 시간 | `deleted_at` | `TIMESTAMP` | NULL | `NULL` | - | 탈퇴 요청한 시간 |
| 탈퇴 상태 | `deletion_status` | `VARCHAR(20)` | NOT NULL | `'active'` | INDEX | active/pending_deletion/deleted |
| 탈퇴 사유 | `deletion_reason` | `VARCHAR(500)` | NULL | `NULL` | - | 사용자가 입력한 탈퇴 사유 |
| 삭제 예정 시간 | `deletion_scheduled_at` | `TIMESTAMP` | NULL | `NULL` | INDEX | 실제 삭제 예정 시간 |

#### 테이블: `user_deletion_logs`

| 논리적 | 물리적 | 타입 | NULL 허용 | 기본값 | 키/인덱스 | 비고 |
|--------|--------|------|-----------|--------|-----------|------|
| ID | `id` | `BIGSERIAL` | NOT NULL | AUTO | PRIMARY KEY | 고유 식별자 |
| 사용자 ID | `user_id` | `BIGINT` | NOT NULL | - | INDEX | 탈퇴한 사용자 ID |
| 이메일 | `email` | `VARCHAR(255)` | NOT NULL | - | - | 탈퇴 당시 이메일 |
| 탈퇴 사유 | `reason` | `VARCHAR(500)` | NULL | `NULL` | - | 탈퇴 사유 |
| IP 주소 | `ip_address` | `INET` | NULL | `NULL` | - | 요청 IP |
| 사용자 에이전트 | `user_agent` | `TEXT` | NULL | `NULL` | - | 브라우저 정보 |
| 요청 시간 | `requested_at` | `TIMESTAMP` | NOT NULL | `NOW()` | INDEX | 탈퇴 요청 시간 |
| 완료 시간 | `completed_at` | `TIMESTAMP` | NULL | `NULL` | - | 탈퇴 처리 완료 시간 |
| 상태 | `status` | `VARCHAR(20)` | NOT NULL | `'requested'` | - | requested/cancelled/completed |

---

## 2. Customer Support (고객지원)

### 2.1 공지사항

#### 테이블: `notices`

| 논리적 | 물리적 | 타입 | NULL 허용 | 기본값 | 키/인덱스 | 비고 |
|--------|--------|------|-----------|--------|-----------|------|
| 공지 ID | `id` | `BIGSERIAL` | NOT NULL | AUTO | PRIMARY KEY | 고유 식별자 |
| 제목 | `title` | `VARCHAR(255)` | NOT NULL | - | GIN INDEX | 공지사항 제목 |
| 내용 | `content` | `TEXT` | NOT NULL | - | GIN INDEX | 공지사항 내용 |
| 상단 고정 여부 | `pinned` | `BOOLEAN` | NOT NULL | `FALSE` | INDEX | 상단 고정 여부 |
| 공개 여부 | `is_active` | `BOOLEAN` | NOT NULL | `TRUE` | INDEX | 공개 여부 |
| 조회수 | `view_count` | `INTEGER` | NOT NULL | `0` | - | 조회 횟수 |
| 작성자 ID | `admin_id` | `BIGINT` | NULL | `NULL` | FK | admins.id 참조 |
| 생성 시간 | `created_at` | `TIMESTAMP` | NOT NULL | `NOW()` | INDEX | 생성 시간 |
| 수정 시간 | `updated_at` | `TIMESTAMP` | NOT NULL | `NOW()` | - | 마지막 수정 시간 |

### 2.2 FAQ 카테고리

#### 테이블: `faq_categories`

| 논리적 | 물리적 | 타입 | NULL 허용 | 기본값 | 키/인덱스 | 비고 |
|--------|--------|------|-----------|--------|-----------|------|
| 카테고리 ID | `id` | `BIGSERIAL` | NOT NULL | AUTO | PRIMARY KEY | 고유 식별자 |
| 이름 | `name` | `VARCHAR(100)` | NOT NULL | - | UNIQUE INDEX | 카테고리 이름 |
| 설명 | `description` | `VARCHAR(255)` | NULL | `NULL` | - | 카테고리 설명 |
| 정렬 우선순위 | `ordering` | `INTEGER` | NOT NULL | `0` | INDEX | 낮을수록 먼저 표시 |
| 활성화 여부 | `is_active` | `BOOLEAN` | NOT NULL | `TRUE` | INDEX | 활성화 여부 |
| 생성 시간 | `created_at` | `TIMESTAMP` | NOT NULL | `NOW()` | - | 생성 시간 |
| 수정 시간 | `updated_at` | `TIMESTAMP` | NOT NULL | `NOW()` | - | 마지막 수정 시간 |

### 2.3 FAQ (자주 묻는 질문)

#### 테이블: `faqs`

| 논리적 | 물리적 | 타입 | NULL 허용 | 기본값 | 키/인덱스 | 비고 |
|--------|--------|------|-----------|--------|-----------|------|
| FAQ ID | `id` | `BIGSERIAL` | NOT NULL | AUTO | PRIMARY KEY | 고유 식별자 |
| 카테고리 ID | `category_id` | `BIGINT` | NOT NULL | - | FK, INDEX | faq_categories.id 참조 |
| 질문 | `question` | `VARCHAR(500)` | NOT NULL | - | GIN INDEX | 자주 묻는 질문 |
| 답변 | `answer` | `TEXT` | NOT NULL | - | GIN INDEX | 질문에 대한 답변 |
| 카테고리 내 순서 | `ordering` | `INTEGER` | NOT NULL | `0` | INDEX | 카테고리 내 정렬 순서 |
| 공개 여부 | `is_active` | `BOOLEAN` | NOT NULL | `TRUE` | INDEX | 공개 여부 |
| 조회수 | `view_count` | `INTEGER` | NOT NULL | `0` | INDEX | 조회 횟수 |
| 도움됨 수 | `helpful_count` | `INTEGER` | NOT NULL | `0` | - | 사용자가 누른 도움됨 수 |
| 작성자 ID | `admin_id` | `BIGINT` | NULL | `NULL` | FK | admins.id 참조 |
| 생성 시간 | `created_at` | `TIMESTAMP` | NOT NULL | `NOW()` | - | 생성 시간 |
| 수정 시간 | `updated_at` | `TIMESTAMP` | NOT NULL | `NOW()` | - | 마지막 수정 시간 |

### 2.4 문의하기

#### 테이블: `support_categories`

| 논리적 | 물리적 | 타입 | NULL 허용 | 기본값 | 키/인덱스 | 비고 |
|--------|--------|------|-----------|--------|-----------|------|
| 카테고리 ID | `id` | `BIGSERIAL` | NOT NULL | AUTO | PRIMARY KEY | 고유 식별자 |
| 이름 | `name` | `VARCHAR(100)` | NOT NULL | - | - | 문의 카테고리명 |
| 설명 | `description` | `VARCHAR(255)` | NULL | `NULL` | - | 카테고리 설명 |
| 정렬 순서 | `ordering` | `INTEGER` | NOT NULL | `0` | - | 정렬 우선순위 |
| 활성화 여부 | `is_active` | `BOOLEAN` | NOT NULL | `TRUE` | - | 활성화 여부 |
| 생성 시간 | `created_at` | `TIMESTAMP` | NOT NULL | `NOW()` | - | 생성 시간 |

#### 테이블: `support_tickets`

| 논리적 | 물리적 | 타입 | NULL 허용 | 기본값 | 키/인덱스 | 비고 |
|--------|--------|------|-----------|--------|-----------|------|
| 티켓 ID | `id` | `BIGSERIAL` | NOT NULL | AUTO | PRIMARY KEY | 고유 식별자 |
| 티켓 번호 | `ticket_number` | `VARCHAR(20)` | NOT NULL | - | UNIQUE INDEX | CS240101001 형태 |
| 사용자 ID | `user_id` | `BIGINT` | NOT NULL | - | FK, INDEX | users.id 참조 |
| 카테고리 ID | `category_id` | `BIGINT` | NULL | `NULL` | FK | support_categories.id 참조 |
| 제목 | `subject` | `VARCHAR(255)` | NOT NULL | - | - | 문의 제목 |
| 내용 | `content` | `TEXT` | NOT NULL | - | - | 문의 내용 |
| 우선순위 | `priority` | `VARCHAR(20)` | NOT NULL | `'normal'` | INDEX | low/normal/high/urgent |
| 상태 | `status` | `VARCHAR(30)` | NOT NULL | `'open'` | INDEX | open/in_progress/pending_customer/resolved/closed |
| 담당자 ID | `assignee_id` | `BIGINT` | NULL | `NULL` | FK, INDEX | admins.id 참조 |
| 최초 응답 시간 | `first_response_at` | `TIMESTAMP` | NULL | `NULL` | - | 첫 응답 시간 |
| 해결 시간 | `resolved_at` | `TIMESTAMP` | NULL | `NULL` | - | 해결 완료 시간 |
| 종료 시간 | `closed_at` | `TIMESTAMP` | NULL | `NULL` | - | 티켓 종료 시간 |
| 만족도 점수 | `satisfaction_score` | `INTEGER` | NULL | `NULL` | - | 1-5점 만족도 |
| 생성 시간 | `created_at` | `TIMESTAMP` | NOT NULL | `NOW()` | INDEX | 생성 시간 |
| 수정 시간 | `updated_at` | `TIMESTAMP` | NOT NULL | `NOW()` | - | 마지막 수정 시간 |

#### 테이블: `support_ticket_replies`

| 논리적 | 물리적 | 타입 | NULL 허용 | 기본값 | 키/인덱스 | 비고 |
|--------|--------|------|-----------|--------|-----------|------|
| 댓글 ID | `id` | `BIGSERIAL` | NOT NULL | AUTO | PRIMARY KEY | 고유 식별자 |
| 티켓 ID | `ticket_id` | `BIGINT` | NOT NULL | - | FK, INDEX | support_tickets.id 참조 |
| 작성자 ID | `author_id` | `BIGINT` | NOT NULL | - | - | 사용자 또는 관리자 ID |
| 작성자 타입 | `author_type` | `VARCHAR(20)` | NOT NULL | - | - | user/admin |
| 내용 | `content` | `TEXT` | NOT NULL | - | - | 댓글 내용 |
| 내부 메모 여부 | `is_internal` | `BOOLEAN` | NOT NULL | `FALSE` | - | 관리자 전용 메모인지 |
| 생성 시간 | `created_at` | `TIMESTAMP` | NOT NULL | `NOW()` | INDEX | 생성 시간 |

#### 테이블: `support_ticket_attachments`

| 논리적 | 물리적 | 타입 | NULL 허용 | 기본값 | 키/인덱스 | 비고 |
|--------|--------|------|-----------|--------|-----------|------|
| 첨부파일 ID | `id` | `BIGSERIAL` | NOT NULL | AUTO | PRIMARY KEY | 고유 식별자 |
| 티켓 ID | `ticket_id` | `BIGINT` | NOT NULL | - | FK, INDEX | support_tickets.id 참조 |
| 댓글 ID | `reply_id` | `BIGINT` | NULL | `NULL` | FK | support_ticket_replies.id 참조 |
| 저장된 파일명 | `filename` | `VARCHAR(255)` | NOT NULL | - | - | 서버에 저장된 파일명 |
| 원본 파일명 | `original_filename` | `VARCHAR(255)` | NOT NULL | - | - | 사용자가 업로드한 원본 파일명 |
| 파일 크기 | `file_size` | `INTEGER` | NOT NULL | - | - | 바이트 단위 |
| MIME 타입 | `mime_type` | `VARCHAR(100)` | NOT NULL | - | - | 파일 형식 |
| 파일 경로 | `file_path` | `VARCHAR(500)` | NOT NULL | - | - | 실제 저장 경로 |
| 업로드한 사용자 | `uploaded_by` | `BIGINT` | NOT NULL | - | - | 업로드한 사용자 ID |
| 생성 시간 | `created_at` | `TIMESTAMP` | NOT NULL | `NOW()` | - | 업로드 시간 |

### 2.5 약관 및 정책

#### 테이블: `policy_documents`

| 논리적 | 물리적 | 타입 | NULL 허용 | 기본값 | 키/인덱스 | 비고 |
|--------|--------|------|-----------|--------|-----------|------|
| 정책 ID | `id` | `BIGSERIAL` | NOT NULL | AUTO | PRIMARY KEY | 고유 식별자 |
| 정책 타입 | `type` | `VARCHAR(20)` | NOT NULL | - | INDEX | terms/privacy/refund/community |
| 제목 | `title` | `VARCHAR(255)` | NOT NULL | - | - | 정책 문서 제목 |
| 내용 | `content` | `TEXT` | NOT NULL | - | - | 정책 내용 |
| 버전 | `version` | `VARCHAR(20)` | NOT NULL | - | - | v1.2.0 형태 |
| 시행일 | `effective_date` | `DATE` | NOT NULL | - | INDEX | 정책 시행일 |
| 활성 여부 | `is_active` | `BOOLEAN` | NOT NULL | `TRUE` | INDEX | 현재 유효한 버전인지 |
| 작성자 ID | `admin_id` | `BIGINT` | NULL | `NULL` | FK | admins.id 참조 |
| 생성 시간 | `created_at` | `TIMESTAMP` | NOT NULL | `NOW()` | - | 생성 시간 |

---

## PostgreSQL DDL

```sql
-- 비밀번호 초기화 토큰
CREATE TABLE password_reset_tokens (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    email VARCHAR(255) NOT NULL,
    token VARCHAR(255) NOT NULL UNIQUE,
    code VARCHAR(6) NOT NULL,
    verified BOOLEAN NOT NULL DEFAULT FALSE,
    used BOOLEAN NOT NULL DEFAULT FALSE,
    attempts INTEGER NOT NULL DEFAULT 0,
    expires_at TIMESTAMP NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_password_reset_user_email ON password_reset_tokens(user_id, email);
CREATE INDEX idx_password_reset_expires_at ON password_reset_tokens(expires_at);

-- users 테이블 수정
ALTER TABLE users ADD COLUMN deleted_at TIMESTAMP;
ALTER TABLE users ADD COLUMN deletion_status VARCHAR(20) NOT NULL DEFAULT 'active';
ALTER TABLE users ADD COLUMN deletion_reason VARCHAR(500);
ALTER TABLE users ADD COLUMN deletion_scheduled_at TIMESTAMP;

CREATE INDEX idx_users_deletion_status ON users(deletion_status);
CREATE INDEX idx_users_deletion_scheduled ON users(deletion_scheduled_at);

-- 회원 탈퇴 로그
CREATE TABLE user_deletion_logs (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT NOT NULL,
    email VARCHAR(255) NOT NULL,
    reason VARCHAR(500),
    ip_address INET,
    user_agent TEXT,
    requested_at TIMESTAMP NOT NULL DEFAULT NOW(),
    completed_at TIMESTAMP,
    status VARCHAR(20) NOT NULL DEFAULT 'requested'
);

CREATE INDEX idx_user_deletion_logs_user_id ON user_deletion_logs(user_id);
CREATE INDEX idx_user_deletion_logs_requested_at ON user_deletion_logs(requested_at);

-- 공지사항
CREATE TABLE notices (
    id BIGSERIAL PRIMARY KEY,
    title VARCHAR(255) NOT NULL,
    content TEXT NOT NULL,
    pinned BOOLEAN NOT NULL DEFAULT FALSE,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    view_count INTEGER NOT NULL DEFAULT 0,
    admin_id BIGINT,
    created_at TIMESTAMP NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_notices_pinned_active ON notices(pinned, is_active);
CREATE INDEX idx_notices_created_at ON notices(created_at);
CREATE INDEX idx_notices_title_gin ON notices USING gin(to_tsvector('korean', title));
CREATE INDEX idx_notices_content_gin ON notices USING gin(to_tsvector('korean', content));

-- FAQ 카테고리
CREATE TABLE faq_categories (
    id BIGSERIAL PRIMARY KEY,
    name VARCHAR(100) NOT NULL UNIQUE,
    description VARCHAR(255),
    ordering INTEGER NOT NULL DEFAULT 0,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_faq_categories_ordering_active ON faq_categories(ordering, is_active);

-- FAQ
CREATE TABLE faqs (
    id BIGSERIAL PRIMARY KEY,
    category_id BIGINT NOT NULL REFERENCES faq_categories(id) ON DELETE CASCADE,
    question VARCHAR(500) NOT NULL,
    answer TEXT NOT NULL,
    ordering INTEGER NOT NULL DEFAULT 0,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    view_count INTEGER NOT NULL DEFAULT 0,
    helpful_count INTEGER NOT NULL DEFAULT 0,
    admin_id BIGINT,
    created_at TIMESTAMP NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_faqs_category_ordering ON faqs(category_id, ordering, is_active);
CREATE INDEX idx_faqs_view_count ON faqs(view_count);
CREATE INDEX idx_faqs_question_gin ON faqs USING gin(to_tsvector('korean', question));
CREATE INDEX idx_faqs_answer_gin ON faqs USING gin(to_tsvector('korean', answer));

-- 문의 카테고리
CREATE TABLE support_categories (
    id BIGSERIAL PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    description VARCHAR(255),
    ordering INTEGER NOT NULL DEFAULT 0,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

-- 문의 티켓
CREATE TABLE support_tickets (
    id BIGSERIAL PRIMARY KEY,
    ticket_number VARCHAR(20) UNIQUE NOT NULL,
    user_id BIGINT NOT NULL REFERENCES users(id),
    category_id BIGINT REFERENCES support_categories(id),
    subject VARCHAR(255) NOT NULL,
    content TEXT NOT NULL,
    priority VARCHAR(20) NOT NULL DEFAULT 'normal',
    status VARCHAR(30) NOT NULL DEFAULT 'open',
    assignee_id BIGINT,
    first_response_at TIMESTAMP,
    resolved_at TIMESTAMP,
    closed_at TIMESTAMP,
    satisfaction_score INTEGER,
    created_at TIMESTAMP NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_support_tickets_user_status ON support_tickets(user_id, status);
CREATE INDEX idx_support_tickets_assignee_status ON support_tickets(assignee_id, status);
CREATE INDEX idx_support_tickets_created_at ON support_tickets(created_at);

-- 티켓 댓글
CREATE TABLE support_ticket_replies (
    id BIGSERIAL PRIMARY KEY,
    ticket_id BIGINT NOT NULL REFERENCES support_tickets(id) ON DELETE CASCADE,
    author_id BIGINT NOT NULL,
    author_type VARCHAR(20) NOT NULL,
    content TEXT NOT NULL,
    is_internal BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_support_ticket_replies_ticket_created ON support_ticket_replies(ticket_id, created_at);

-- 티켓 첨부파일
CREATE TABLE support_ticket_attachments (
    id BIGSERIAL PRIMARY KEY,
    ticket_id BIGINT NOT NULL REFERENCES support_tickets(id) ON DELETE CASCADE,
    reply_id BIGINT REFERENCES support_ticket_replies(id) ON DELETE CASCADE,
    filename VARCHAR(255) NOT NULL,
    original_filename VARCHAR(255) NOT NULL,
    file_size INTEGER NOT NULL,
    mime_type VARCHAR(100) NOT NULL,
    file_path VARCHAR(500) NOT NULL,
    uploaded_by BIGINT NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_support_ticket_attachments_ticket_id ON support_ticket_attachments(ticket_id);

-- 약관 및 정책
CREATE TABLE policy_documents (
    id BIGSERIAL PRIMARY KEY,
    type VARCHAR(20) NOT NULL,
    title VARCHAR(255) NOT NULL,
    content TEXT NOT NULL,
    version VARCHAR(20) NOT NULL,
    effective_date DATE NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    admin_id BIGINT,
    created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_policy_documents_type_active ON policy_documents(type, is_active);
CREATE INDEX idx_policy_documents_effective_date ON policy_documents(effective_date);
```
