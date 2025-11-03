# ANY-WAY Django API

## ⚠️ 현재 상태
**API 인프라만 준비된 상태입니다.**
- 실제 기능은 아직 구현되지 않음
- 팀원들과 기능을 결정한 후 구현 예정
- 현재는 API 구조와 설정만 완료

## 🚀 시작하기

### 1. 가상환경 설정
```bash
cd backend
python -m venv venv
source venv/bin/activate  # Windows: venv\Scripts\activate
```

### 2. 의존성 설치
```bash
pip install -r requirements.txt
```

### 3. 환경변수 설정
```bash
cp env.example .env
# .env 파일을 편집하여 실제 값으로 변경
```

### 4. 데이터베이스 마이그레이션
```bash
python manage.py makemigrations
python manage.py migrate
```

### 5. 슈퍼유저 생성
```bash
python manage.py createsuperuser
```

### 6. 서버 실행
```bash
python manage.py runserver
```

## 📡 API 엔드포인트 (준비됨)

### 인증 관련 (구현 예정)
- `POST /api/register/` - 회원가입 (TODO)
- `POST /api/login/` - 로그인 (TODO)
- `POST /api/logout/` - 로그아웃 (TODO)
- `POST /api/token/refresh/` - 토큰 갱신 (TODO)

### 사용자 정보 (구현 예정)
- `GET /api/profile/` - 프로필 조회/수정 (TODO)
- `GET /api/info/` - 사용자 정보 조회 (TODO)

### 시스템
- `GET /api/health/` - API 상태 확인 (작동함)

## 🔧 API 테스트 (현재 상태)

### API 상태 확인 (작동함)
```bash
curl -X GET http://localhost:8000/api/health/
```

### 다른 API들 (구현 예정)
```bash
# 현재는 "API 준비됨" 메시지만 반환
curl -X POST http://localhost:8000/api/register/
curl -X POST http://localhost:8000/api/login/
```

## 📝 구현 예정 기능들

### 로그인 방식 옵션
1. **사용자명 + 비밀번호**
2. **이메일 + 비밀번호**
3. **전화번호 + 비밀번호**
4. **소셜 로그인** (Google, Kakao, Apple)
5. **OTP 인증**

### 회원가입 필드 옵션
- 기본 정보 (이름, 이메일, 전화번호)
- 프로필 정보 (사진, 소개)
- 추가 정보 (생년월일, 주소 등)

## 🛠️ 개발 환경

- **Django**: 5.2.7
- **Django REST Framework**: 3.15.2
- **JWT**: djangorestframework-simplejwt
- **CORS**: django-cors-headers

## 📝 주의사항

- 개발 환경에서는 `CORS_ALLOW_ALL_ORIGINS = True`로 설정되어 있습니다.
- 프로덕션 환경에서는 반드시 보안 설정을 강화하세요.
- `.env` 파일은 절대 버전 관리에 포함하지 마세요.
