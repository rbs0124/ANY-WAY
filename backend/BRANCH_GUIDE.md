# 🌿 ANY-WAY 프로젝트 브랜치 사용 가이드

## 📋 목차
1. [브랜치 구조 개요](#브랜치-구조-개요)
2. [브랜치 생성 방법](#브랜치-생성-방법)
3. [작업 분배 가이드](#작업-분배-가이드)
4. [브랜치별 상세 작업 내용](#브랜치별-상세-작업-내용)
5. [협업 워크플로우](#협업-워크플로우)
6. [주의사항](#주의사항)

---

## 🌳 브랜치 구조 개요

### 현재 생성된 브랜치들
```
develop (메인 개발 브랜치)
├── feature/django-api-setup     # API 인프라 (완료)
├── feature/authentication        # 인증 관련 전체
├── feature/main-app-features     # 앱 핵심 기능 전체
└── feature/user-management       # 사용자 관리 전체
```

### 브랜치 역할
- **develop**: 메인 개발 브랜치 (안정적인 코드)
- **feature/**: 기능 개발 브랜치 (개발 중인 코드)

---

## 🔧 브랜치 생성 방법

### 1. 기본 명령어
```bash
# develop 브랜치로 이동
git checkout develop

# 최신 코드 받기
git pull origin develop

# 새 브랜치 생성 및 이동
git checkout -b feature/브랜치이름

# 브랜치를 GitHub에 푸시
git push origin feature/브랜치이름
```

### 2. 브랜치 이름 규칙
```
feature/기능명-세부내용
예시:
- feature/login-ui
- feature/register-logic
- feature/profile-edit
- feature/social-login
```

---

## 👥 작업 분배 가이드

### 담당자별 권장 브랜치

#### 🔐 **개발자A: 인증 시스템 담당**
```bash
feature/authentication
├── feature/login-ui              # 로그인 화면
├── feature/register-ui           # 회원가입 화면
├── feature/password-reset         # 비밀번호 재설정
└── feature/social-login          # 소셜 로그인
```

#### 🏠 **개발자B: 메인 앱 기능 담당**
```bash
feature/main-app-features
├── feature/navigation            # 네비게이션
├── feature/dashboard             # 대시보드
├── feature/search                # 검색 기능
└── feature/notifications         # 알림 시스템
```

#### 👤 **개발자C: 사용자 관리 담당**
```bash
feature/user-management
├── feature/profile-management     # 프로필 관리
├── feature/account-settings      # 계정 설정
├── feature/friend-system         # 친구 시스템
└── feature/user-preferences      # 사용자 설정
```

---

## 📝 브랜치별 상세 작업 내용

### 🔐 Authentication (인증 관련)

#### `feature/login-ui`
**작업 내용:**
- 로그인 화면 UI 구현
- 사용자명/이메일 입력 필드
- 비밀번호 입력 필드
- 로그인 버튼 및 스타일링
- 에러 메시지 표시

**완료 조건:**
- [ ] 로그인 폼 UI 완성
- [ ] 입력 검증 로직
- [ ] 에러 처리
- [ ] 반응형 디자인

#### `feature/register-ui`
**작업 내용:**
- 회원가입 화면 UI 구현
- 회원가입 폼 (이름, 이메일, 비밀번호 등)
- 비밀번호 확인 필드
- 약관 동의 체크박스
- 회원가입 버튼

**완료 조건:**
- [ ] 회원가입 폼 UI 완성
- [ ] 입력 검증 로직
- [ ] 약관 동의 처리
- [ ] 성공/실패 메시지

#### `feature/social-login`
**작업 내용:**
- Google 로그인 버튼
- Kakao 로그인 버튼
- Apple 로그인 버튼
- 소셜 로그인 연동

**완료 조건:**
- [ ] 소셜 로그인 버튼 UI
- [ ] 각 플랫폼 연동
- [ ] 토큰 처리
- [ ] 사용자 정보 매핑

### 🏠 Main App Features (앱 핵심 기능)

#### `feature/navigation`
**작업 내용:**
- 하단 탭 네비게이션
- 스택 네비게이션
- 화면 전환 애니메이션
- 네비게이션 상태 관리

**완료 조건:**
- [ ] 탭 네비게이션 구현
- [ ] 화면 전환 로직
- [ ] 상태 관리
- [ ] 애니메이션 효과

#### `feature/dashboard`
**작업 내용:**
- 메인 화면 레이아웃
- 사용자 정보 표시
- 빠른 액션 버튼
- 통계 카드

**완료 조건:**
- [ ] 대시보드 레이아웃
- [ ] 사용자 정보 표시
- [ ] 액션 버튼 구현
- [ ] 데이터 연동

#### `feature/search`
**작업 내용:**
- 검색 입력 필드
- 검색 결과 화면
- 자동완성 기능
- 검색 히스토리

**완료 조건:**
- [ ] 검색 UI 구현
- [ ] 검색 로직
- [ ] 자동완성
- [ ] 히스토리 관리

### 👤 User Management (사용자 관리)

#### `feature/profile-management`
**작업 내용:**
- 프로필 조회 화면
- 프로필 수정 화면
- 프로필 사진 업로드
- 프로필 공개 설정

**완료 조건:**
- [ ] 프로필 조회 UI
- [ ] 프로필 수정 UI
- [ ] 사진 업로드
- [ ] 설정 기능

#### `feature/account-settings`
**작업 내용:**
- 계정 정보 수정
- 이메일/전화번호 변경
- 비밀번호 변경
- 계정 삭제

**완료 조건:**
- [ ] 계정 설정 UI
- [ ] 정보 수정 기능
- [ ] 보안 검증
- [ ] 삭제 확인

---

## 🔄 협업 워크플로우

### 1. 작업 시작
```bash
# 1. 담당 브랜치로 이동
git checkout feature/authentication

# 2. 세부 브랜치 생성
git checkout -b feature/login-ui

# 3. 작업 시작
# 코드 작성...
```

### 2. 작업 중간 저장
```bash
# 변경사항 추가
git add .

# 커밋
git commit -m "Add login UI components"

# 푸시
git push origin feature/login-ui
```

### 3. 작업 완료 후
```bash
# 1. Pull Request 생성
# GitHub에서 PR 생성

# 2. 코드 리뷰 요청
# 팀원들에게 리뷰 요청

# 3. 승인 후 머지
# PL이 승인 후 develop에 머지
```

---

## ⚠️ 주의사항

### 🚫 하지 말아야 할 것들
- **develop 브랜치에 직접 커밋** ❌
- **다른 사람의 브랜치에 직접 푸시** ❌
- **충돌 해결 없이 머지** ❌
- **테스트 없이 PR 생성** ❌

### ✅ 해야 할 것들
- **작업 전 브랜치 생성** ✅
- **의미있는 커밋 메시지** ✅
- **코드 리뷰 요청** ✅
- **테스트 후 PR 생성** ✅

### 📞 문제 발생 시
1. **충돌 발생**: PL에게 연락
2. **브랜치 문제**: 팀원들과 상의
3. **코드 오류**: 코드 리뷰 요청

---

## 📅 작업 일정

### 1주차
- [ ] 브랜치 생성 및 환경 설정
- [ ] 기본 UI 컴포넌트 구현

### 2주차
- [ ] 핵심 기능 구현
- [ ] 백엔드 API 연동

### 3주차
- [ ] 기능 통합 및 테스트
- [ ] 버그 수정

### 4주차
- [ ] 최종 테스트
- [ ] 문서화 완료

---

## 🎯 성공 기준

### 개별 작업
- [ ] 담당 기능 완성
- [ ] 테스트 통과
- [ ] 코드 리뷰 승인

### 팀 전체
- [ ] 모든 기능 통합
- [ ] 전체 테스트 통과
- [ ] 사용자 테스트 완료

---

## 📞 연락처

- **PL**: [이름] - [연락처]
- **개발자A**: [이름] - [연락처]
- **개발자B**: [이름] - [연락처]
- **개발자C**: [이름] - [연락처]

---

**💡 팁**: 작업 중 궁금한 점이 있으면 언제든 팀원들에게 물어보세요!
