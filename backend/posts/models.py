from django.db import models
from django.conf import settings # 유저 모델 가져오기

# 1. 채팅방 모델 (HEAD에서 가져옴 - 흐름6)
# (chat 앱이 아직 없으니까 임시로 정의)
# (추후 실시간 채팅 기능 구현 시 필드 확장 예정)
class ChatRoom(models.Model):
    name = models.CharField(max_length=100)
    is_active = models.BooleanField(default=True) # "종료된 채팅방" 구분용

    def __str__(self):
        return self.name

# 2. '게시물(공고)' 모델 (홈화면의 목록)
class TaxiPost(models.Model):
    # 작성자
    author = models.ForeignKey( 
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='taxi_posts')
    
    # 기본 정보
    title = models.CharField(max_length=100) # 공고 제목
    departure = models.CharField(max_length=50)
    destination = models.CharField(max_length=50)
    boarding_time = models.DateTimeField() 
    
    # 인원 정보
    current_members = models.IntegerField(default=1)
    max_members = models.IntegerField(default=4)

    # 상태 관리 (OPEN, FULL, CLOSED)
    STATUS_CHOICES = (
        ('OPEN', '모집 중'),    # 기본 상태
        ('FULL', '모집 완료'),  # 인원이 다 찼을 때
        ('CLOSED', '탑승 완료'), # 택시 탑승이 끝났을 때
    )
    status = models.CharField(max_length=10, choices=STATUS_CHOICES, default='OPEN')

    # 시간 정보
    created_at = models.DateTimeField(auto_now_add=True)
    
    # [통합] 채팅방 연결(흐름 6)
    chatroom = models.OneToOneField( 
        ChatRoom,
        on_delete=models.SET_NULL,
        null=True,
        blank=True
    )
    
    def __str__(self):
        # 관리자 페이지 등에서 이 객체를 문자열로 표현하는 방식임
        # 예: [모집 중] 수리관 갑니다 (10:30)
        return f'[{self.get_status_display()}] {self.title} ({self.boarding_time.strftime("%H:%M")})'

    class Meta:
        # 이 모델의 기본 정렬 순서
        # 'boarding_time': 탑승 시간이 빠른 순서대로 (오름차순)
        ordering = ['boarding_time']


# 3. 참여자 모델(흐름 5, 6: "공고에 참여")
class Participant(models.Model):
    post = models.ForeignKey( # "어떤 게시물(공고)에"
        TaxiPost,
        on_delete=models.CASCADE,
        related_name='participants' # .participants.count()로 현재 인원 수 체크
    )
    user = models.ForeignKey( # "어떤 유저가"
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='joined_posts'
    )
    joined_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        unique_together = ('post', 'user') # 중복 참여 방지

    def __str__(self):
        return f'{self.user.username} -> {self.post}'
    
# 4. 정산 모델 (7. 입금 요청)
class Settlement(models.Model):
    # "어떤 '공고(Post)'에 '대한' 정산인지" 1:1로 연결
    post = models.OneToOneField(
        TaxiPost, 
        on_delete=models.CASCADE, 
        related_name='settlement'
    )
    total_amount = models.IntegerField() # '방장'이 '입력'할 '총 요금'
    amount_per_person = models.IntegerField() # '서버'가 '계산'할 '1/N'
    is_completed = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"{self.post.title} - 정산"

# 5. 정산 납부자 모델 (누가 '돈 냈는지' 체크용)
class SettlementParticipant(models.Model):
    settlement = models.ForeignKey(
        Settlement, 
        on_delete=models.CASCADE, 
        related_name='participants'
    )
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, 
        on_delete=models.CASCADE
    )
    has_paid = models.BooleanField(default=False) # '돈 냈는지' 체크

    def __str__(self):
        return f"{self.settlement} - {self.user.username}"

    
# ('알림' 스펙 5번에서 언젠가 필요할 필드라 미리 추가)
    departure_time = models.DateTimeField(null=True, blank=True)
    
    created_at = models.DateTimeField(auto_now_add=True)
    max_participants = models.PositiveIntegerField(default=4) # 최대 탑승 인원

    def __str__(self):
        return self.title