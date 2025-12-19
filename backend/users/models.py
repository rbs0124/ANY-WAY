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

