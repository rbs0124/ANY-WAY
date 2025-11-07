from django.contrib.auth.models import AbstractUser, BaseUserManager
from django.db import models

# Create your models here.

#UserManager (유저 생성 관리자)
# Django의 기본 User 생성 방식(username 사용)을 우리가 원하는 방식(dmail 사용)으로 
# 덮어쓰기(override) 하기 위해 필요한 헬퍼 클래스 생성
class UserManager(BaseUserManager):
    
    #일반 유저 생성 로직
    #(python manage.py createuser)
    def create_user(self, email, password, **extra_fields):

        #1. 이메일은 필수 항목임을 Django에게 알려줌
        if not email:
            raise ValueError('The Email must be set')
        
        #2. 이메일 주소를 정규화
        email = self.normalize_email(email)

        #3.[기능정의서: 회원가입 5번] 닉네임 = 이메일 앞자리(학번) 저장
        #"학번@gs.anyang.ac.kr"에서 "@"를 기준으로 나눠서 "학번" 부분만 추출
        nickname=email.split('@')[0]
        extra_fields['nickname'] = nickname

        #4. email과 nickname을 User 모델에 저장
        user =self.model(email=email, **extra_fields )

        #5.비밀번호는 절대 그대로 저장하지 않음. Django의 암호화 기능 사용
        user.set_password(password) 

        #6. 완성된 유저 모델을 DB에 저장
        user.save()
        return user
    
    #----관리자 유저(superuser) 생성 로직 ----
    #(python manage.py createsuperuser)
    def create_superuser(self, email, password, **extra_fields):

        #관리자는 기본적으로 staff권한과 superuser 권한을 가져야 함
        extra_fields.setdefault('is_staff', True)
        extra_fields.setdefault('is_superuser', True)
        extra_fields.setdefault('is_active',True) #이메일 인증 없이 바로 활성화

        #권한이 올바르게 설정되었는지 확인
        if extra_fields.get('is_staff') is not True:
            raise ValueError('Superuser must have is_staff=True.')
        if extra_fields.get('is_superuser') is not True:
            raise ValueError('Superuser must have is_superuser=True.')
        
        #최종적으로 create_user 함수를 호출하여 관리자 계정을 생성
        return self.create_user(email, password, **extra_fields)
    
    #==============================
    ## User (우리 '회원' 테이블 설계도)
    #===============================

    #Django의 기본 User 모델(AbstractUser)을 상속받아 필요한 부분만 수정함.
class User(AbstractUser):
        #[기능정의서: 로그인 부분] username 필드 대신 email을 ID로 사용할 것이므로,
        # Django 기본 User 모델의 username 필드는 사용하지 않도록 None으로 설정
        username = None

        #[기능정의서: 로그인 부분] email을 사용자의 고유 ID로 사용할 것
        #unique=True: 중복된 이메일로 가입할 수 없도록 DB에서 막아줌
        email = models.EmailField(unique=True)

        #[기능정의서: 회원가입 5번] "닉네임 = 이메일 앞자리(학번)"저장
        #UserManager가 추출한 닉네임(학번)을 저장할 공간(필드)
        #unique=True:닉네임(학번)도 중복되지 않도록 설정
        nickname = models.CharField(max_length=50, unique=True)

        #----Django 로그인 설정 덮어쓰기 (override) ----

        #1. Django 로그인 시스템이 Id로 username 필드 대신 'email'필드를 사용하도록 설정
        USERNAME_FIELD = 'email'

        #2. createsuperuser 명령어로 관리자 생성 시, ID/PW외에
        # 추가로 꼭 입력받아야 할 필드를 지정한다. (여기서는 nickname)
        REQUIRED_FIELDS = ['nickname']

        #3. 이 User모델을 생성할 때, 위에서 우리가 직접 만든 UserManager를 
        #사용하도록 Django에게 알려줌
        objects = UserManager()

        #관리자 페이지 등에서 User 객체를 표시할 때 이메일 주소가 보이도록 설정
        def __str__(self):
            return self.email