from django.db import models
from django.conf import settings  # 유저(User) 모델 가져오려고


# "이전 정산 내역" (e.g., '안양역 택시팟')
class Settlement(models.Model):
    title = models.CharField(max_length=100)  # 정산 이름 (e.g., '안양역 택시팟')
    total_amount = models.IntegerField()  # 총 정산 금액
    created_at = models.DateTimeField(auto_now_add=True)  # 생성 날짜

    class Meta:
        db_table = "settlements_settlement"
        indexes = [
            models.Index(
                fields=["-created_at"], name="settlements_settlement_created_at_idx"
            )
        ]

    def __str__(self):
        return self.title


# "정산 인원 및 체크 정보" (e.g., A 5000원 [체크O], B 5000원 [체크X])
class SettlementParticipant(models.Model):
    # 이 '참가자' 정보가 어떤 '정산'에 묶여있는지 연결 (ForeignKey)
    settlement = models.ForeignKey(
        Settlement,
        on_delete=models.CASCADE,
        related_name="participants",  # 나중에 Settlement에서 .participants로 접근 가능
    )
    # 이 '참가자'가 누구인지 유저(User)와 연결
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="settlement_participants",
    )
    amount_to_pay = models.IntegerField()  # 내야 할 금액
    has_paid = models.BooleanField(default=False)  # "체크" 여부 (돈 냈는지)

    class Meta:
        db_table = "settlements_settlementparticipant"
        indexes = [
            models.Index(
                fields=["settlement", "user"],
                name="settlements_settlementparticipant_settlement_user_idx",
            ),
            models.Index(
                fields=["user"],
                name="settlements_settlementparticipant_user_id_idx",
            ),
        ]

    def __str__(self):
        return f"{self.settlement.title} - {self.user.email}"