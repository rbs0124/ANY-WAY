# SUPPORT API 명세서
ANY-WAY Backend Support Module  
Version: 2025-11-15  
작성자: Auto-generated Spec

## 1. 개요
Support 모듈은 서비스 공지(Notice), FAQ, 사용자 문의(Inquiry), 약관/정책(TermsPolicy)에 대한
- 공개 조회 API (Public)
- 관리자 전용 CRUD / 관리 API (Admin)
를 제공합니다.  
확장 사항으로 다음 기능이 구현되어 있습니다:
1. 관리자 전용 CRUD 엔드포인트 (공지 / FAQ / 약관 / 문의 상태/답변)
2. 문의 상태 변경 및 관리자 답변 업데이트 API
3. 전역 페이지네이션 (PageNumberPagination, 기본 20건)
4. 검색 기능 (q 파라미터를 통한 부분 일치 검색)
5. 첨부 파일 업로드 시 MIME 검증 (python-magic 사용 가능 시 내용 기반, fallback: mimetypes)

## 2. 인증 / 권한
- Public 엔드포인트: AllowAny
- 사용자 전용(Inquiry 작성/내 목록/내 상세): IsAuthenticated (JWT 액세스 토큰 필요)
- 관리자 전용 CRUD / 관리: IsAdminUser (Django User의 is_staff=True)
- JWT 발급: POST /api/token/ (기존 users 앱 Email 기반 로그인 구현 참조)

## 3. 페이지네이션
전역 설정 (config/settings.py):
```
DEFAULT_PAGINATION_CLASS = PageNumberPagination
PAGE_SIZE = 20
```
- 요청 파라미터: `?page=1` (2,3,...)
- 응답 포맷 예시:
```json
{
  "count": 42,
  "next": "http://server/api/support/notices/?page=2",
  "previous": null,
  "results": [ ... 실제 데이터 ... ]
}
```

## 4. 공통 Query 파라미터
| 파라미터 | 타입 | 적용 리소스 | 설명 |
|----------|------|-------------|------|
| q        | str  | Notices, FAQ, Inquiries(내/관리자), Admin Notices/FAQ | 제목/내용/질문/답변/사용자 이메일 등 부분 일치 검색 |
| category | int  | FAQ(공개), Admin FAQ | FAQCategory PK로 필터 |
| status   | str(enum) | Admin Inquiries | NEW / IN_PROGRESS / ANSWERED / CLOSED |
| type     | str(enum) | Admin Terms, TermsTypeLatestView | SERVICE / PRIVACY / YOUTH / OPERATION / PERSONAL_INFO_AGREE |

## 5. 데이터 모델 (요약)
### Notice
| 필드 | 타입 | 설명 |
|------|------|------|
| title | str(<=200) | 제목 |
| content | text | 본문 |
| pinned | bool | 상단 고정 |
| is_active | bool | 공개 여부 |
| published_at | datetime | 게시 시각(정렬) |
| created_at / updated_at | datetime | 자동 메타 |

### FAQCategory
| 필드 | 타입 | 설명 |
|------|------|------|
| name | str | 이름 |
| ordering | int | 정렬 우선순위 |

### FAQ
| 필드 | 타입 | 설명 |
|------|------|------|
| category | FK(FAQCategory) | 카테고리 |
| question | str | 질문 |
| answer | text | 답변 |
| ordering | int | 카테고리 내 순서 |
| is_active | bool | 공개 여부 |

### Inquiry
| 필드 | 타입 | 설명 |
|------|------|------|
| user | FK(User) | 작성자 |
| title | str | 제목 |
| content | text | 내용 |
| status | enum | NEW / IN_PROGRESS / ANSWERED / CLOSED |
| admin_reply | text(blank) | 관리자 답변 |
| replied_at | datetime(null) | 최초 답변 시각 |
| created_at / updated_at | datetime | 자동 메타 |

### InquiryAttachment
| 필드 | 타입 | 설명 |
|------|------|------|
| inquiry | FK(Inquiry) | 문의 참조 |
| file | FileField | 저장 경로: inquiries/%Y/%m/%d/ |
| original_name | str | 업로드 원본 이름 |
| content_type | str | 검증된 MIME |
| size | int | 바이트 크기 |
| uploaded_at | datetime | 업로드 시각 |

### TermsPolicy
| 필드 | 타입 | 설명 |
|------|------|------|
| type | enum | 정책 타입 |
| version | int | 버전(동일 type 내 unique) |
| content | text | 전문 |
| effective_date | date | 효력 발생일 |
| is_current | bool | 현재 사용 여부 |
| created_at | datetime | 생성 시각 |

## 6. Inquiry 상태 전이 규칙
기본 흐름:  
NEW → IN_PROGRESS → ANSWERED → CLOSED  
역행 불가(Serializer에서 이전 단계로 낮추기 금지).  
관리자 `admin_reply` 최초 입력 시:
- replied_at 자동 설정
- status가 NEW 또는 IN_PROGRESS이면 ANSWERED로 승격

## 7. 첨부 파일 업로드 및 MIME 검증
- Serializer: `InquiryCreateSerializer`
- 파라미터: multipart/form-data, 키 `attachments[]`
- 제한:
  - 최대 10개
  - 파일 당 최대 20MB
  - 0바이트 파일 금지
- 허용 MIME (감지된 값 기준):
  - image/png
  - image/jpeg (jpg 포함)
  - application/pdf
  - text/plain
- 검증 절차:
  1. python-magic 설치되어 있으면 `magic.from_buffer`로 내용 기반 MIME 추출
  2. 실패 시 `mimetypes.guess_type(filename)` fallback
  3. 감지 MIME이 허용 목록 외면 ValidationError
  4. 선언된 content_type과 감지된 값이 명백히 다르면 ValidationError
  5. 저장 시 `content_type` 필드에 감지된 MIME 기록
- 향후 확장(TODO):
  - ClamAV 또는 외부 AV API 추가 → `_validate_and_scan` 내부에서 is_safe 여부 판단

## 8. 엔드포인트 상세

### 8.1 Public (비인증 또는 일반 인증)
| 메서드 | 경로 | 설명 | 검색/필터 |
|--------|------|------|-----------|
| GET | /api/support/notices/ | 공지 목록 (is_active=True) | q |
| GET | /api/support/notices/{id}/ | 공지 상세 | - |
| GET | /api/support/faqs/ | FAQ 목록 | category, q |
| GET | /api/support/faqs/{id}/ | FAQ 상세 | - |
| POST | /api/support/inquiries/ | 문의 작성 (첨부 포함) | - |
| GET | /api/support/inquiries/mine/ | 내가 작성한 문의 목록 | q |
| GET | /api/support/inquiries/mine/{id}/ | 내 문의 상세 | - |
| GET | /api/support/terms/current/ | is_current=True 약관/정책 목록 | - |
| GET | /api/support/terms/{type}/latest/ | 특정 타입 최신 버전 | type(path) |

### 8.2 Admin (is_staff 필요)
| 메서드 | 경로 | 설명 | 검색/필터 |
|--------|------|------|-----------|
| GET | /api/support/admin/inquiries/ | 문의 전체 목록 | status, q |
| GET | /api/support/admin/inquiries/{id}/ | 문의 상세 | - |
| PATCH/PUT | /api/support/admin/inquiries/{id}/ | 상태 / 답변 업데이트 | - |
| GET/POST | /api/support/admin/notices/ | 공지 목록/생성 | q |
| GET/PATCH/PUT/DELETE | /api/support/admin/notices/{id}/ | 공지 상세/수정/삭제 | - |
| GET/POST | /api/support/admin/faqs/ | FAQ 목록/생성 | category, q |
| GET/PATCH/PUT/DELETE | /api/support/admin/faqs/{id}/ | FAQ 상세/수정/삭제 | - |
| GET/POST | /api/support/admin/terms/ | 약관/정책 목록/생성 | type |
| GET/PATCH/PUT/DELETE | /api/support/admin/terms/{id}/ | 약관/정책 상세/수정/삭제 | - |

### 8.3 요청/응답 예시

#### 공지 목록
GET /api/support/notices/?q=테스트
```json
{
  "count": 2,
  "next": null,
  "previous": null,
  "results": [
    { "id": 10, "title": "테스트 공지", "pinned": true, "published_at": "2025-11-15T09:00:00Z" },
    { "id": 7, "title": "점검 예정 안내", "pinned": false, "published_at": "2025-11-14T12:00:00Z" }
  ]
}
```

#### 문의 작성 (첨부 포함)
POST /api/support/inquiries/
Content-Type: multipart/form-data
```
title = "로그인 오류 문의"
content = "모바일에서 500 에러 발생"
attachments[] = file1.png
attachments[] = capture.pdf
```
성공 응답:
```json
{
  "id": 34,
  "title": "로그인 오류 문의",
  "content": "모바일에서 500 에러 발생",
  "status": "NEW",
  "admin_reply": "",
  "replied_at": null,
  "created_at": "2025-11-15T10:12:00Z",
  "updated_at": "2025-11-15T10:12:00Z",
  "attachments": [
    {
      "id": 91,
      "original_name": "file1.png",
      "file": "/media/inquiries/2025/11/15/file1.png",
      "content_type": "image/png",
      "size": 182344,
      "uploaded_at": "2025-11-15T10:12:00Z"
    },
    {
      "id": 92,
      "original_name": "capture.pdf",
      "file": "/media/inquiries/2025/11/15/capture.pdf",
      "content_type": "application/pdf",
      "size": 34211,
      "uploaded_at": "2025-11-15T10:12:00Z"
    }
  ]
}
```

#### 관리자 문의 답변/상태 업데이트
PATCH /api/support/admin/inquiries/34/
```json
{
  "status": "IN_PROGRESS"
}
```
응답:
```json
{
  "id": 34,
  "title": "로그인 오류 문의",
  "content": "모바일에서 500 에러 발생",
  "status": "IN_PROGRESS",
  "admin_reply": "",
  "replied_at": null,
  "updated_at": "2025-11-15T10:20:00Z",
  "created_at": "2025-11-15T10:12:00Z"
}
```
다음 PATCH:
```json
{
  "admin_reply": "앱 1.0.3 버전에서 수정 예정입니다."
}
```
응답(자동 상태 ANSWERED + replied_at 설정):
```json
{
  "id": 34,
  "title": "로그인 오류 문의",
  "content": "모바일에서 500 에러 발생",
  "status": "ANSWERED",
  "admin_reply": "앱 1.0.3 버전에서 수정 예정입니다.",
  "replied_at": "2025-11-15T10:25:31Z",
  "updated_at": "2025-11-15T10:25:31Z",
  "created_at": "2025-11-15T10:12:00Z"
}
```

#### FAQ 관리자 생성
POST /api/support/admin/faqs/
```json
{
  "category": 3,
  "question": "푸시 알림이 안 와요",
  "answer": "설정 > 알림 권한을 확인하세요.",
  "ordering": 0,
  "is_active": true
}
```

#### 약관 생성
POST /api/support/admin/terms/
```json
{
  "type": "SERVICE",
  "version": 2,
  "content": "서비스 이용약관 v2 전문...",
  "effective_date": "2025-12-01",
  "is_current": true
}
```

## 9. 오류/검증 응답 예시
| 상황 | HTTP 코드 | 예시 바디 |
|------|-----------|-----------|
| 인증 없음 (보호 엔드포인트) | 401 | {"detail": "Authentication credentials were not provided."} |
| 권한 부족 (관리자 전용) | 403 | {"detail": "You do not have permission to perform this action."} |
| 잘못된 상태 역행 | 400 | {"status": ["이전 단계로 되돌릴 수 없습니다."]} |
| MIME 불허 파일 업로드 | 400 | {"attachments": ["지원하지 않는 파일 형식입니다: application/x-msdownload"]} |
| 파일 크기 초과 | 400 | {"attachments": ["각 첨부 파일은 20MB 이하여야 합니다."]} |
| 첨부 개수 초과 | 400 | {"attachments": ["첨부 파일은 최대 10개까지 업로드할 수 있습니다."]} |

## 10. 성능 / 최적화
- `select_related("category")` 및 `prefetch_related("attachments")` 적용
- 검색(Q 객체)은 단순 icontains → 향후 대량 데이터 시 PostgreSQL Full Text / ElasticSearch 고려
- 페이지네이션 기본 20 → 클라이언트 요구 시 커스터마이즈 (커스텀 Pagination 클래스)

## 11. 향후 확장 제안
| 영역 | 제안 |
|------|------|
| 첨부 파일 보안 | ClamAV 연동 / 비동기 스캔(Celery) |
| TermsPolicy is_current 관리 | 새로운 버전 생성 시 동일 type 기존 레코드 자동 비활성 로직 추가 |
| Bulk 작업 | 공지/FAQ 일괄 활성/비활성/pinned 설정 Admin API |
| 검색 고도화 | 다중 필드 가중치 / 전문 검색 / 키워드 하이라이트 |
| 감사 로그 | 관리자 변경(답변, 상태변경, 정책 버전) Audit Trail 모델/시그널 추가 |
| 응답 캐시 | 공지/FAQ/약관 등 읽기 많은 리소스 Redis 캐시 적용 |

## 12. 테스트 체크리스트
| 항목 | 기대 결과 |
|------|------------|
| 공지 검색 q | 필터된 결과 |
| FAQ category + q | 교집합 필터 결과 |
| Inquiry 생성 첨부 MIME 검증 | 허용되는 파일만 업로드 |
| 관리자 문의 status 역행 | 400 응답 |
| 관리자 문의 답변 최초 작성 | status ANSWERED + replied_at 설정 |
| 약관 최신 조회 | 가장 높은 version 반환 |
| 페이지네이션 | count/next/previous/results 구조 정상 |

## 13. 의존성/환경 주의
- python-magic 미설치 시 내용 기반 MIME 추론 불가 → mimetypes fallback
- 파일 저장은 기본 MEDIA_ROOT (SQLite 개발환경) → 운영 시 S3 등 스토리지 교체 필요
- is_staff 설정된 관리자 계정 필요 (Django admin에서 지정)

## 14. 변경 이력
| 날짜 | 내용 |
|------|------|
| 2025-11-15 | 관리자 CRUD / 검색 / 페이지네이션 / MIME 검증 명세 최초 작성 |
| 2025-11-15 | Inquiry 상태 전이 & 답변 자동 replied_at 반영 로직 문서화 |

## 15. 용어
| 용어 | 정의 |
|------|------|
| CRUD | Create, Read, Update, Delete |
| MIME | 파일 형식(콘텐츠 타입) |
| IC ontains | 대소문자 구분 없는 부분 문자열 검색 |
| Inquiry | 사용자 문의 티켓 |
| TermsPolicy | 약관 또는 정책 버전 레코드 |

## 16. FAQ (내부 운영용)
Q: 파일 확장자만 보고 차단/허용하는가?  
A: 아니오. 가능하면 python-magic 내용 기반 MIME, 실패 시 확장자 기반 추론.

Q: 관리자 답변 후 상태를 다시 IN_PROGRESS로 바꾸고 싶으면?  
A: 현재 로직은 역행(ANSWERED → IN_PROGRESS) 금지. 추가 요구 시 별도 Override 플래그 도입 고려.

Q: 약관 버전 자동 승격(is_current 토글)은?  
A: 현재 수동. 필요 시 TermsPolicyAdminSerializer의 create/update에서 동일 type 기존 is_current False 처리 추가 가능.

---

본 문서는 Support 모듈의 현재 기능을 요약한 참조용 명세입니다. 추가 요구사항이나 정책 변경 발생 시 버전 이력에 반영하세요.