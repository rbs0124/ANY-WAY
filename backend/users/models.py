from django.db import models
from django.contrib.auth.models import BaseUserManager, AbstractBaseUser, PermissionsMixin
from django.contrib.auth.hashers import make_password, check_password
from django.conf import settings
from datetime import datetime, timedelta
from typing import ClassVar, cast

# ================================
# UserManager (유저 생성 관리자)
# ================================
class UserManager(BaseUserManager):
    
    def create_user(self, email, password=None, **extra_fields):
        if not email:
            raise ValueError('The Email must be set')
        
        email = self.normalize_email(email)
        
        if 'nickname' not in extra_fields:
            nickname = email.split('@')[0]
            extra_fields['nickname'] = nickname
        
        # is_staff, is_active, is_superuser는 DB 필드에 맞게 처리
        # 모델 정의에 따라 auth 필드를 is_staff/is_superuser로 매핑할 수 있음
        
        user = self.model(email=email, **extra_fields)
        
        if password:
            user.set_password(password)
        
        user.save(using=self._db)
        return user
    
    def create_superuser(self, email, password=None, **extra_fields):
        # 관리자 권한 설정 (여기서는 auth 필드를 True로 설정)
        extra_fields.setdefault('auth', True)
        
        user = self.create_user(email, password, **extra_fields)
        
        return user


# ================================
# Custom User Model
# ================================
class User(AbstractBaseUser, PermissionsMixin):
    """
    기존 DB 테이블 구조에 맞춘 완전 커스텀 User 모델
    Django 인증 시스템과 연동하기 위해 AbstractBaseUser, PermissionsMixin 상속
    """
    
    # DB 테이블의 실제 필드들
    uid = models.AutoField(primary_key=True, db_column='uid')
    email = models.EmailField(unique=True, db_column='email')
    password = models.CharField(max_length=255, db_column='password')
    nickname = models.CharField(max_length=50, unique=True, db_column='nickname')
    
    # 권한 관련 필드 (is_staff, is_superuser 역할을 auth가 대신하거나 매핑됨)
    auth = models.BooleanField(default=False, db_column='auth')
    
    # 추가 정보 필드
    bell_bool = models.BooleanField(default=True, db_column='bell_bool')
    bank_account = models.CharField(max_length=100, blank=True, null=True, db_column='bank_account')
    created_at = models.DateTimeField(auto_now_add=True, db_column='created_at')
    
    # AbstractBaseUser에는 last_login이 포함되어 있으나, 
    # 기존 DB에 없다면 아래처럼 명시하거나 마이그레이션이 필요할 수 있습니다.
    last_login = models.DateTimeField(blank=True, null=True, db_column='last_login')

    # Django 설정
    USERNAME_FIELD = 'email'
    REQUIRED_FIELDS = ['nickname']
    
    objects = UserManager()

    class Meta:
        db_table = "users_user"
        indexes = [
            models.Index(fields=["email"], name="users_user_email_idx"),
            models.Index(fields=["nickname"], name="users_user_nickname_idx"),
        ]

    def __str__(self):
        return self.email
    
    # 비밀번호 암호화/검증 메서드 (AbstractBaseUser가 기본 제공하지만 오버라이드 가능)
    def set_password(self, raw_password):
        self.password = make_password(raw_password)
    
    def check_password(self, raw_password):
        return check_password(raw_password, self.password)
    
    # Django Admin 필수 속성 매핑
    @property
    def is_staff(self):
        return self.auth  # auth가 True면 staff 권한 부여
    
    @property
    def is_active(self):
        return True  # 기본적으로 항상 활성 상태
    
    @property
    def is_superuser(self):
        return self.auth  # auth가 True면 superuser 권한 부여


# ===============================
# Announcement (공지사항 테이블)
# ===============================
class Announcement(models.Model):
    """
    택시 공유 공고 모델
    상태: 0=CLOSED(마감), 1=OPEN(모집중), 2=FULL(인원마감)
    """
    announcement_id = models.AutoField(primary_key=True, db_column='announcement_id')
    author = models.ForeignKey(
        settings.AUTH_USER_MODEL, # User 모델을 직접 참조하는 것보다 settings 권장
        on_delete=models.CASCADE,
        db_column='author_id',
        related_name='announcements'
    )
    title = models.CharField(max_length=100, db_column='title')
    departure = models.CharField(max_length=50, db_column='departure')
    destination = models.CharField(max_length=255, db_column='destination')
    departure_time = models.DateTimeField(db_column='departure_time')
    content = models.TextField(db_column='content')
    status = models.IntegerField(default=1, db_column='status')  # 0=CLOSED, 1=OPEN, 2=FULL
    current_members = models.IntegerField(default=1, db_column='current_members')
    max_members = models.IntegerField(default=4, db_column='max_members')
    created_at = models.DateTimeField(auto_now_add=True, db_column='created_at')

    class Meta:
        db_table = "posts_announcement" # 테이블 이름 수정 (기존 코드는 passwordresetcode였음)
        indexes = [
            models.Index(
                fields=["status", "departure_time"],
                name="idx_announcement_status_time",
            )
        ]

    def __str__(self):
        status_display = {0: '마감', 1: '모집중', 2: '인원마감'}
        return f"[{status_display.get(self.status, '알수없음')}] {self.title} - {self.destination}"


# ===============================
# UserNotificationSettings
# ===============================
class UserNotificationSettings(models.Model):
    """유저의 알림 설정을 저장하는 모델."""

    user = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="notification_settings",
    )

    allow_chat_messages = models.BooleanField(default=True)
    allow_joins_leaves = models.BooleanField(default=True)
    allow_departure = models.BooleanField(default=True)
    allow_payment = models.BooleanField(default=True)

    class Meta:
        db_table = "users_usernotificationsettings"

    def __str__(self):
        return f"{self.user.email}'s Notification Settings"