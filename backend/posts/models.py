from django.conf import settings
from django.db import models


# (임시) '채팅방' 모델 (흐름 6 때문에 '필수')
class ChatRoom(models.Model):
    name = models.CharField(max_length=100)
    is_active = models.BooleanField(default=True)  # "종료된 채팅방" 구분용
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "posts_chatroom"

    def __str__(self):
        return self.name


class Post(models.Model):
    # 선택 가능한 공고 상태 정의 (튜플) - From TaxiPost
    STATUS_CHOICES = (
        ("OPEN", "모집 중"),  # 기본 상태
        ("FULL", "모집 완료"),  # 인원이 다 찼을 때
        ("CLOSED", "탑승 완료"),  # 택시 탑승이 끝났을 때
    )

    title = models.CharField(max_length=100)  # 공고 제목
    content = models.TextField()  # 공고 내용

    # 택시팟 핵심 정보 - From TaxiPost
    departure = models.CharField(max_length=50, default="")  # 출발지
    destination = models.CharField(max_length=50, default="")  # 목적지

    author = models.ForeignKey(  # 작성자
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="my_posts"
    )
    chatroom = models.OneToOneField(  # 연결된 채팅방 (흐름 6)
        ChatRoom, on_delete=models.SET_NULL, null=True, blank=True
    )

    # ('알림' 스펙 5번에서 언젠가 필요할 필드라 미리 추가)
    # TaxiPost uses boarding_time, we stick to departure_time for consistency with existing HEAD code
    departure_time = models.DateTimeField()

    created_at = models.DateTimeField(auto_now_add=True)
    max_participants = models.PositiveIntegerField(default=4)  # 최대 탑승 인원

    # status 필드 (최대 10자, choices 옵션 적용, 기본값 'OPEN')
    status = models.CharField(max_length=10, choices=STATUS_CHOICES, default="OPEN")

    class Meta:
        db_table = "posts_post"
        ordering = ["departure_time"]

    def __str__(self):
        return self.title


# '참가자' 모델 (흐름 5, 6: "공고에 참여")
class Participant(models.Model):
    post = models.ForeignKey(  # "어떤 게시물(공고)에"
        Post,
        on_delete=models.CASCADE,
        related_name="participants",  # .participants.count()로 현재 인원 수 체크
    )
    user = models.ForeignKey(  # "어떤 유저가"
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="joined_posts"
    )
    joined_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "posts_participant"
        # 중복 참여 방지
        unique_together = ("post", "user")

    def __str__(self):
        return f"{self.user.email} -> {self.post.title}"


# '정산' 뼈대 (7. 입금 요청) - Post와 연결된 정산
class PostSettlement(models.Model):
    # "어떤 '공고(Post)'에 '대한' 정산인지" 1:1로 연결
    post = models.OneToOneField(
        Post, on_delete=models.CASCADE, related_name="settlement"
    )
    total_amount = models.IntegerField()  # '방장'이 '입력'할 '총 요금'
    amount_per_person = models.IntegerField()  # '서버'가 '계산'할 '1/N'
    is_completed = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "posts_postsettlement"

    def __str__(self):
        return f"{self.post.title} - 정산"


# '정산 참가자' (누가 '돈 냈는지' 체크용) - PostSettlement와 연결
class PostSettlementParticipant(models.Model):
    settlement = models.ForeignKey(
        PostSettlement, on_delete=models.CASCADE, related_name="participants"
    )
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="post_settlement_participants",
    )
    has_paid = models.BooleanField(default=False)  # '돈 냈는지' 체크
    paid_at = models.DateTimeField(null=True, blank=True)  # 결제 시간

    class Meta:
        db_table = "posts_postsettlementparticipant"

    def __str__(self):
        return f"{self.settlement} - {self.user.email}"
