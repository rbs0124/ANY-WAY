# app/models.py

from django.db import models
from django.utils import timezone
from django.contrib.auth import get_user_model # Django 기본 유저 모델

# Django가 관리하는 User 모델을 'User'라는 변수로 가져옴
User = get_user_model() 

class TaxiPost(models.Model):
    """
    택시팟 공고(게시글) 정보를 저장하는 DB 테이블(모델)임.
    """
    
    # --- 1. 게시글 기본 정보 ---
    
    # 작성자 (FK: Foreign Key - User 모델과 1:N 관계)
    # on_delete=models.CASCADE: 유저가 탈퇴(삭제)되면, 이 유저가 쓴 글도 모두 삭제됨
    # related_name='taxi_posts': User 모델에서 이 유저가 쓴 글들을 찾을 때 사용할 이름 (예: user.taxi_posts.all())
    author = models.ForeignKey(User, on_delete=models.CASCADE, related_name='taxi_posts')
    
    # 공고 제목 (최대 100자)
    title = models.CharField(max_length=100)
    
    # --- 2. 택시팟 핵심 정보 ---
    
    # 출발지 (예: "XX역 1번 출구")
    departure = models.CharField(max_length=50) 
    
    # 목적지 (예: "수리관", "운동장")
    destination = models.CharField(max_length=50)
    
    # 탑승 희망 시간 (날짜와 시간 모두 포함)
    boarding_time = models.DateTimeField() 
    
    # --- 3. 인원 정보 ---
    
    # 현재 참여 인원 (기본값 1명 = 작성자 본인)
    current_members = models.IntegerField(default=1)
    
    # 최대 모집 인원 (기본값 4명)
    max_members = models.IntegerField(default=4)

    # --- 4. 공고 상태 관리 ---
    
    # 선택 가능한 공고 상태 정의 (튜플)
    STATUS_CHOICES = (
        ('OPEN', '모집 중'),    # 기본 상태
        ('FULL', '모집 완료'),  # 인원이 다 찼을 때
        ('CLOSED', '탑승 완료'), # 택시 탑승이 끝났을 때
    )
    
    # status 필드 (최대 10자, choices 옵션 적용, 기본값 'OPEN')
    status = models.CharField(max_length=10, choices=STATUS_CHOICES, default='OPEN')

    # --- 5. 기타 정보 ---
    
    # 공고 등록 시간 (auto_now_add=True: 처음 생성될 때의 시간 자동 저장)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        # 관리자 페이지 등에서 이 객체를 문자열로 표현하는 방식임
        # 예: [모집 중] 수리관 갑니다 (10:30)
        return f'[{self.get_status_display()}] {self.title} ({self.boarding_time.strftime("%H:%M")})'

    class Meta:
        # 이 모델의기본 정렬 순서
        #         # 'boarding_time': 탑승 시간이 빠른 순서대로 (오 름차순)
        ordering = ['boarding_time']