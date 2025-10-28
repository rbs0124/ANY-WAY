# ANY-WAY Django API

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

## 📡 API 엔드포인트

### 인증 관련
- `POST /api/register/` - 회원가입
- `POST /api/login/` - 로그인
- `POST /api/logout/` - 로그아웃
- `POST /api/token/refresh/` - 토큰 갱신

### 사용자 정보
- `GET /api/profile/` - 프로필 조회/수정
- `GET /api/info/` - 사용자 정보 조회

### 시스템
- `GET /api/health/` - API 상태 확인

## 🔧 API 사용 예시

### 회원가입
```bash
curl -X POST http://localhost:8000/api/register/ \
  -H "Content-Type: application/json" \
  -d '{
    "username": "testuser",
    "email": "test@example.com",
    "first_name": "Test",
    "last_name": "User",
    "password": "testpassword123",
    "password_confirm": "testpassword123"
  }'
```

### 로그인
```bash
curl -X POST http://localhost:8000/api/login/ \
  -H "Content-Type: application/json" \
  -d '{
    "username": "testuser",
    "password": "testpassword123"
  }'
```

### 인증이 필요한 요청
```bash
curl -X GET http://localhost:8000/api/profile/ \
  -H "Authorization: Bearer YOUR_ACCESS_TOKEN"
```

## 🛠️ 개발 환경

- **Django**: 5.2.7
- **Django REST Framework**: 3.15.2
- **JWT**: djangorestframework-simplejwt
- **CORS**: django-cors-headers

## 📝 주의사항

- 개발 환경에서는 `CORS_ALLOW_ALL_ORIGINS = True`로 설정되어 있습니다.
- 프로덕션 환경에서는 반드시 보안 설정을 강화하세요.
- `.env` 파일은 절대 버전 관리에 포함하지 마세요.
