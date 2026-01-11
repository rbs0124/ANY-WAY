from django.contrib.auth.models import BaseUserManager
from django.contrib.auth.hashers import make_password, check_password
from django.db import models
from django.contrib.auth.models import AbstractUser

# (수정) User 모델
class User(AbstractUser):
    # '닉네임' -> 학번 저장용, 중복 불가
    nickname = models.CharField(max_length=50, unique=True) 
    
    # '인증여부'
    auth = models.BooleanField(default=False)
    
    # '알림여부' (-> 1. 알림 거부 기능)
    bell_bool = models.BooleanField(default=True)
    
    # '계좌번호'
    bank_account = models.CharField(max_length=100, null=True, blank=True)

# Create your models here.

#UserManager (유저 생성 관리자)
class UserManager(BaseUserManager):
    
    def create_user(self, email, password=None, **extra_fields):
        if not email:
            raise ValueError('The Email must be set')
        
        email = self.normalize_email(email)
        
        if 'nickname' not in extra_fields:
            nickname = email.split('@')[0]
            extra_fields['nickname'] = nickname
        
        # is_staff, is_active, is_superuser는 저장하지 않음
        extra_fields.pop('is_staff', None)
        extra_fields.pop('is_active', None)
        extra_fields.pop('is_superuser', None)
        
        user = self.model(email=email, **extra_fields)
        
        if password:
            user.set_password(password)
        
        user.save(using=self._db)
        return user
    
    def create_superuser(self, email, password=None, **extra_fields):
        # auth를 True로 설정 (DB에 저장됨)
        extra_fields.setdefault('auth', True)
        
        user = self.create_user(email, password, **extra_fields)
        
        # 메모리에만 설정 (DB에는 저장 안됨)
        user.is_staff = True
        user.is_superuser = True
        user.is_active = True
        
        return user


#==============================
## User (완전 커스텀 User 모델)
#===============================

class User(models.Model):
    """
    기존 DB 테이블 구조에 맞춘 완전 커스텀 User 모델
    """
    
    # DB 테이블의 실제 필드들 (저장됨)
    uid = models.AutoField(primary_key=True, db_column='uid')
    email = models.EmailField(unique=True, db_column='email')
    password = models.CharField(max_length=255, db_column='password')
    nickname = models.CharField(max_length=50, unique=True, db_column='nickname')
    auth = models.BooleanField(default=False, db_column='auth')
    bell_bool = models.BooleanField(default=True, db_column='bell_bool')
    bank_account = models.CharField(max_length=100, blank=True, null=True, db_column='bank_account')
    created_at = models.DateTimeField(auto_now_add=True, db_column='created_at')
    
    # Django 설정
    USERNAME_FIELD = 'email'
    REQUIRED_FIELDS = ['nickname']
    EMAIL_FIELD = 'email'
    
    objects = UserManager()
    
    class Meta:
        db_table = 'users'
        managed = False
        # Migration 경고 무시
        app_label = 'users'
    
    def __str__(self):
        return self.email
    
    # 비밀번호 암호화/검증 메서드
    def set_password(self, raw_password):
        self.password = make_password(raw_password)
    
    def check_password(self, raw_password):
        return check_password(raw_password, self.password)
    
    # Django Admin 필수 속성 (메모리에만 존재, DB에 저장 안됨)
    @property
    def is_staff(self):
        return self.auth  # auth가 True면 staff
    
    @property
    def is_active(self):
        return True  # 항상 활성
    
    @property
    def is_superuser(self):
        return self.auth  # auth가 True면 superuser
    
    # Django Admin 권한 메서드
    def has_perm(self, perm, obj=None):
        return self.is_superuser
    
    def has_module_perms(self, app_label):
        return self.is_superuser
    
    @property
    def is_anonymous(self):
        return False
    
    @property
    def is_authenticated(self):
        return True
    
    # Django가 요구하는 메서드
    def get_username(self):
        return self.email
    
    def natural_key(self):
        return (self.email,)


#==============================
## Announcement (공지사항 테이블)
#===============================
class Announcement(models.Model):
    """
    택시 공유 공고 모델
    상태: 0=CLOSED(마감), 1=OPEN(모집중), 2=FULL(인원마감)
    """
    announcement_id = models.AutoField(primary_key=True, db_column='announcement_id')
    author = models.ForeignKey(
        User,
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
        db_table = 'announcements'
        managed = False
        ordering = ['departure_time']

    def __str__(self):
        status_display = {0: '마감', 1: '모집중', 2: '인원마감'}
        return f"[{status_display.get(self.status, '알수없음')}] {self.title} - {self.destination}"


#==============================
## Participant (참가자 테이블)
#===============================
class Participant(models.Model):
    participant_id = models.AutoField(primary_key=True, db_column='participant_id')
    user = models.ForeignKey(
        User, 
        on_delete=models.CASCADE, 
        db_column='user_id',
        related_name='participations'
    )
    announcement = models.ForeignKey(
        Announcement, 
        on_delete=models.CASCADE, 
        db_column='announcement_id',
        related_name='participants'
    )
    is_host = models.BooleanField(default=False, db_column='is_host')

    class Meta:
        db_table = 'participants'
        managed = False
        unique_together = [['user', 'announcement']]

    def __str__(self):
        return f"{self.user.nickname} - {self.announcement.destination}"
