# chatsettlement/models.py
# 채팅방, 참여자, 정산, 메시지, 정산 히스토리 등 도메인 모델을 정의하는 파일입니다.

from django.db import models  # Django ORM 모델을 사용하기 위한 모듈
from django.conf import settings  # 사용자 모델 설정에 접근하기 위한 모듈


# user_model은 Django에서 설정된 사용자 모델 경로를 나타내는 변수입니다.
user_model = settings.AUTH_USER_MODEL


class ChatRoomStatus(models.TextChoices):
    """
    채팅방 상태를 정의하는 선택지 클래스입니다.
    """

    BEFORE_DEPARTURE = "BEFORE_DEPARTURE", "출발 전"
    SETTLEMENT_IN_PROGRESS = "SETTLEMENT_IN_PROGRESS", "정산 진행 중"
    SETTLED = "SETTLED", "정산 완료"
    FORCE_CLOSED = "FORCE_CLOSED", "강제 종료"


class ParticipantRole(models.TextChoices):
    """
    채팅방 참여자의 역할을 정의하는 선택지 클래스입니다.
    """

    OWNER = "OWNER", "방장"
    MEMBER = "MEMBER", "동승자"


class ParticipantSettlementStatus(models.TextChoices):
    """
    참여자의 정산 상태를 정의하는 선택지 클래스입니다.
    """

    NOT_REQUIRED = "NOT_REQUIRED", "정산 대상 아님"
    WAITING_FOR_TRANSFER = "WAITING_FOR_TRANSFER", "입금 대기"
    TRANSFER_DONE_PENDING_CONFIRM = "TRANSFER_DONE_PENDING_CONFIRM", "입금 완료, 확인 대기"
    CONFIRMED = "CONFIRMED", "입금 확인 완료"
    UNPAID_FORCE_CLOSED = "UNPAID_FORCE_CLOSED", "미정산 강제 종료"


class SettlementStatus(models.TextChoices):
    """
    정산 전체 상태를 정의하는 선택지 클래스입니다.
    """

    NOT_STARTED = "NOT_STARTED", "정산 시작 전"
    IN_PROGRESS = "IN_PROGRESS", "정산 진행 중"
    COMPLETED = "COMPLETED", "정산 완료"
    FORCE_CLOSED = "FORCE_CLOSED", "강제 종료"


class TransferStatus(models.TextChoices):
    """
    개별 정산 항목(사람별)의 송금 상태를 정의하는 선택지 클래스입니다.
    """

    WAITING = "WAITING", "입금 대기"
    TRANSFER_REQUESTED = "TRANSFER_REQUESTED", "입금 요청됨"
    TRANSFER_PROOF_UPLOADED = "TRANSFER_PROOF_UPLOADED", "입금 캡처 업로드됨"
    CONFIRMED_BY_PAYER = "CONFIRMED_BY_PAYER", "결제자가 입금 확인"
    NO_TRANSFER_FORCE_CLOSED = "NO_TRANSFER_FORCE_CLOSED", "미입금 강제 종료"


class ChatRoom(models.Model):
    """
    공고/라이드에 대응하는 채팅방 정보를 저장하는 모델입니다.
    """

    # ride_post_id는 외부 공고(라이드) 엔티티의 ID를 참조하는 정수 필드입니다.
    ride_post_id = models.IntegerField()
    # created_by는 채팅방을 생성한 사용자(보통 공고 작성자)를 나타내는 외래키입니다.
    created_by = models.ForeignKey(
        user_model,
        on_delete=models.CASCADE,
        related_name="created_chat_rooms",
    )
    # room_status는 채팅방의 현재 상태를 나타내는 문자열 필드입니다.
    room_status = models.CharField(
        max_length=32,
        choices=ChatRoomStatus.choices,
        default=ChatRoomStatus.BEFORE_DEPARTURE,
    )
    # departure_time은 택시 출발 시간을 나타내는 날짜/시간 필드입니다.
    departure_time = models.DateTimeField()
    # departed_at은 방장이 출발 버튼을 눌러 실제 출발 처리한 시각입니다.
    departed_at = models.DateTimeField(null=True, blank=True)
    # created_at은 채팅방이 생성된 시각을 나타내는 날짜/시간 필드입니다.
    created_at = models.DateTimeField(auto_now_add=True)
    # updated_at은 채팅방 정보가 마지막으로 수정된 시각을 나타내는 날짜/시간 필드입니다.
    updated_at = models.DateTimeField(auto_now=True)
    # deleted_at은 채팅방이 폭파(삭제)된 시각을 나타내는 날짜/시간 필드입니다.
    deleted_at = models.DateTimeField(null=True, blank=True)

    def __str__(self) -> str:
        """
        관리자 화면 등에서 채팅방을 문자열로 표현하기 위한 메서드입니다.
        """
        return f"ChatRoom#{self.id} (ride_post_id={self.ride_post_id})"


class ChatParticipant(models.Model):
    """
    채팅방에 속한 각 참여자 정보를 저장하는 모델입니다.
    """

    # chat_room은 참여자가 속한 채팅방을 나타내는 외래키입니다.
    chat_room = models.ForeignKey(
        ChatRoom,
        on_delete=models.CASCADE,
        related_name="participants",
    )
    # user는 참여자의 사용자 계정을 나타내는 외래키입니다.
    user = models.ForeignKey(
        user_model,
        on_delete=models.CASCADE,
        related_name="chat_participations",
    )
    # nickname은 채팅방에서 표시될 참여자의 닉네임을 저장하는 문자열 필드입니다.
    nickname = models.CharField(max_length=50)
    # role은 참여자의 역할(방장/동승자)을 나타내는 문자열 필드입니다.
    role = models.CharField(
        max_length=16,
        choices=ParticipantRole.choices,
        default=ParticipantRole.MEMBER,
    )
    # can_leave는 현재 시점에서 채팅방을 나갈 수 있는지 여부를 나타내는 불리언 필드입니다.
    can_leave = models.BooleanField(default=True)
    # settlement_status는 참여자의 정산 상태를 나타내는 문자열 필드입니다.
    settlement_status = models.CharField(
        max_length=32,
        choices=ParticipantSettlementStatus.choices,
        default=ParticipantSettlementStatus.WAITING_FOR_TRANSFER,
    )
    # joined_at은 사용자가 채팅방에 참여한 시각을 나타내는 날짜/시간 필드입니다.
    joined_at = models.DateTimeField(auto_now_add=True)
    # left_at은 사용자가 채팅방에서 나간 시각을 나타내는 날짜/시간 필드입니다.
    left_at = models.DateTimeField(null=True, blank=True)
    # was_force_kicked는 방장에 의해 강제 퇴장되었는지 여부를 나타내는 불리언 필드입니다.
    was_force_kicked = models.BooleanField(default=False)

    def __str__(self) -> str:
        """
        관리자 화면 등에서 참여자를 문자열로 표현하기 위한 메서드입니다.
        """
        return f"{self.nickname} in ChatRoom#{self.chat_room_id}"


class Settlement(models.Model):
    """
    한 채팅방에 대한 전체 정산 정보를 저장하는 모델입니다.
    """

    # chat_room은 정산이 진행되는 채팅방을 나타내는 외래키입니다.
    chat_room = models.OneToOneField(
        ChatRoom,
        on_delete=models.CASCADE,
        related_name="settlement",
    )
    # payer는 실제로 택시비를 결제한 사용자를 나타내는 외래키입니다.
    payer = models.ForeignKey(
        user_model,
        on_delete=models.CASCADE,
        related_name="paid_settlements",
    )
    # total_amount는 택시비 총액을 나타내는 양의 정수 필드입니다.
    total_amount = models.PositiveIntegerField()
    # per_user_amount는 1/n으로 계산된 1인당 금액을 나타내는 양의 정수 필드입니다.
    per_user_amount = models.PositiveIntegerField()
    # settlement_status는 전체 정산 상태를 나타내는 문자열 필드입니다.
    settlement_status = models.CharField(
        max_length=32,
        choices=SettlementStatus.choices,
        default=SettlementStatus.NOT_STARTED,
    )
    # started_at은 정산이 시작된 시각을 나타내는 날짜/시간 필드입니다.
    started_at = models.DateTimeField(auto_now_add=True)
    # completed_at은 정산이 완료된 시각을 나타내는 날짜/시간 필드입니다.
    completed_at = models.DateTimeField(null=True, blank=True)
    # deadline_at은 출발 후 2시간 등 강제 종료 기준 시각을 나타내는 날짜/시간 필드입니다.
    deadline_at = models.DateTimeField(null=True, blank=True)
    # force_closed_at은 정산이 강제 종료된 시각을 나타내는 날짜/시간 필드입니다.
    force_closed_at = models.DateTimeField(null=True, blank=True)

    def __str__(self) -> str:
        """
        관리자 화면 등에서 정산을 문자열로 표현하기 위한 메서드입니다.
        """
        return f"Settlement for ChatRoom#{self.chat_room_id}"


class SettlementShare(models.Model):
    """
    정산 대상 각 참여자에 대한 1/n 금액과 송금 상태를 저장하는 모델입니다.
    """

    # settlement는 이 항목이 속한 전체 정산을 나타내는 외래키입니다.
    settlement = models.ForeignKey(
        Settlement,
        on_delete=models.CASCADE,
        related_name="shares",
    )
    # participant는 정산 대상 참여자를 나타내는 외래키입니다.
    participant = models.ForeignKey(
        ChatParticipant,
        on_delete=models.CASCADE,
        related_name="settlement_shares",
    )
    # user는 편의를 위해 참여자의 사용자 계정을 직접 참조하는 외래키입니다.
    user = models.ForeignKey(
        user_model,
        on_delete=models.CASCADE,
        related_name="settlement_shares",
    )
    # amount는 정산 대상 참여자가 부담해야 하는 금액을 나타내는 양의 정수 필드입니다.
    amount = models.PositiveIntegerField()
    # transfer_status는 송금/확인 상태를 나타내는 문자열 필드입니다.
    transfer_status = models.CharField(
        max_length=32,
        choices=TransferStatus.choices,
        default=TransferStatus.TRANSFER_REQUESTED,
    )
    # transfer_proof_image는 입금 캡처 이미지를 저장하는 이미지 필드입니다.
    transfer_proof_image = models.ImageField(
        upload_to="settlement_proofs/",
        null=True,
        blank=True,
    )
    # proof_uploaded_at은 입금 캡처가 업로드된 시각을 나타내는 날짜/시간 필드입니다.
    proof_uploaded_at = models.DateTimeField(null=True, blank=True)
    # confirmed_at은 결제자가 최종 확인한 시각을 나타내는 날짜/시간 필드입니다.
    confirmed_at = models.DateTimeField(null=True, blank=True)

    def __str__(self) -> str:
        """
        관리자 화면 등에서 정산 항목을 문자열로 표현하기 위한 메서드입니다.
        """
        return f"Share for {self.participant.nickname} ({self.amount}원)"


class Message(models.Model):
    """
    채팅방에서 주고받는 개별 메시지를 저장하는 모델입니다.
    """

    # chat_room은 메시지가 속한 채팅방을 나타내는 외래키입니다.
    chat_room = models.ForeignKey(
        ChatRoom,
        on_delete=models.CASCADE,  # 방이 삭제되면 메시지도 함께 삭제됩니다.
        related_name="messages",
    )
    # sender_participant는 이 메시지를 보낸 참여자를 나타내는 외래키입니다.
    sender_participant = models.ForeignKey(
        ChatParticipant,
        on_delete=models.CASCADE,
        related_name="messages",
    )
    # sender_name은 메시지 보낸 시점의 표시용 닉네임 스냅샷입니다.
    sender_name = models.CharField(max_length=50)
    # content는 실제 메시지 내용을 저장하는 텍스트 필드입니다.
    content = models.TextField()
    # sent_at은 메시지가 전송된 시각을 기록하는 날짜/시간 필드입니다.
    sent_at = models.DateTimeField(auto_now_add=True)
    # is_system_message는 시스템 안내 메시지인지 여부를 나타내는 불리언 필드입니다.
    is_system_message = models.BooleanField(default=False)

    class Meta:
        # 최신 메시지가 아래쪽에 오도록 시간과 ID 기준 정렬 순서를 정의합니다.
        ordering = ["sent_at", "id"]

    def __str__(self) -> str:
        """
        관리자 화면 등에서 메시지를 문자열로 표현하기 위한 메서드입니다.
        """
        return f"[{self.chat_room_id}] {self.sender_name}: {self.content[:20]}"


class SettlementHistory(models.Model):
    """
    채팅방 폭파 후 각 사용자가 조회할 수 있는 정산 히스토리를 저장하는 모델입니다.
    """

    # user는 이 히스토리 레코드를 조회할 사용자 계정을 나타내는 외래키입니다.
    user = models.ForeignKey(
        user_model,
        on_delete=models.CASCADE,
        related_name="settlement_histories",
    )
    # chat_room_id_snapshot은 원래 채팅방의 ID를 기록하기 위한 정수 필드입니다.
    chat_room_id_snapshot = models.IntegerField()
    # ride_post_id_snapshot은 원래 공고/라이드 ID를 기록하기 위한 정수 필드입니다.
    ride_post_id_snapshot = models.IntegerField()
    # payer_nickname는 실제 결제자의 닉네임을 기록하는 문자열 필드입니다.
    payer_nickname = models.CharField(max_length=50)
    # departure_snapshot은 정산 당시 출발지를 기록하는 문자열 필드입니다.
    departure_snapshot = models.CharField(max_length=50, blank=True, default="")
    # destination_snapshot은 정산 당시 목적지를 기록하는 문자열 필드입니다.
    destination_snapshot = models.CharField(max_length=50, blank=True, default="")
    # total_amount는 당시 택시비 총액을 기록하는 양의 정수 필드입니다.
    total_amount = models.PositiveIntegerField()
    # per_user_amount는 당시 1인당 정산 금액을 기록하는 양의 정수 필드입니다.
    per_user_amount = models.PositiveIntegerField()
    # is_confirmed는 해당 사용자가 최종적으로 입금 확인되었는지 여부를 나타내는 불리언 필드입니다.
    is_confirmed = models.BooleanField(default=False)
    # created_at은 히스토리 레코드가 생성된 시각을 나타내는 날짜/시간 필드입니다.
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self) -> str:
        """
        관리자 화면 등에서 히스토리를 문자열로 표현하기 위한 메서드입니다.
        """
        return f"History for user#{self.user_id} / chat_room#{self.chat_room_id_snapshot}"
