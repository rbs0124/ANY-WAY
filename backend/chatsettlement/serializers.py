# chatsettlement/serializers.py
# REST API에서 사용할 직렬화/역직렬화 로직을 정의하는 파일입니다.
# 모델 인스턴스를 JSON으로 변환하거나, 요청 데이터를 검증하는 역할을 합니다.

from typing import Optional

from rest_framework import serializers  # DRF 직렬화를 위한 모듈
from .models import (
    ChatRoom,
    ChatParticipant,
    Settlement,
    SettlementShare,
    SettlementHistory,
    Message,
    TransferStatus,
)


class ChatParticipantSerializer(serializers.ModelSerializer):
    """
    채팅방 참여자 정보를 직렬화하는 시리얼라이저입니다.
    """

    user_id = serializers.IntegerField(source="user.id", read_only=True)
    bank_account = serializers.CharField(source="user.bank_account", read_only=True)
    account_holder = serializers.SerializerMethodField()

    class Meta:
        # 직렬화할 모델 클래스를 나타내는 변수입니다.
        model = ChatParticipant
        # 포함할 필드 목록을 나타내는 리스트입니다.
        fields = [
            "id",
            "user_id",
            "nickname",
            "role",
            "can_leave",
            "settlement_status",
            "joined_at",
            "left_at",
            "bank_account",
            "account_holder",
        ]

    def get_account_holder(self, obj) -> str:
        if not obj.user:
            return ""
        return obj.user.nickname or obj.user.email or ""


class SettlementShareSerializer(serializers.ModelSerializer):
    """
    개별 정산 항목 정보를 직렬화하는 시리얼라이저입니다.
    """

    # participant_nickname은 정산 대상자의 닉네임을 읽기 전용으로 제공하는 필드입니다.
    participant_nickname = serializers.CharField(
        source="participant.nickname",
        read_only=True,
    )
    # participant_id는 정산 대상 ChatParticipant PK (클라이언트가 share_id와 매칭할 때 사용)
    participant_id = serializers.IntegerField(
        source="participant.id",
        read_only=True,
    )
    # is_confirmed는 해당 사용자의 정산이 완료(결제자 확인)되었는지 여부입니다.
    is_confirmed = serializers.SerializerMethodField()
    # 입금 캡처 이미지 URL (동승자 업로드 후 방장 화면에 표시)
    transfer_proof_image = serializers.SerializerMethodField()

    class Meta:
        # 직렬화할 모델 클래스를 나타내는 변수입니다.
        model = SettlementShare
        # 포함할 필드 목록을 나타내는 리스트입니다.
        fields = [
            "id",
            "participant_id",
            "participant_nickname",
            "amount",
            "transfer_status",
            "is_confirmed",
            "transfer_proof_image",
        ]

    def get_is_confirmed(self, obj) -> bool:
        """
        transfer_status가 결제자 확인 상태인지 여부를 반환합니다.
        """
        return obj.transfer_status == TransferStatus.CONFIRMED_BY_PAYER

    def get_transfer_proof_image(self, obj) -> Optional[str]:
        if not obj.transfer_proof_image or not obj.transfer_proof_image.name:
            return None
        request = self.context.get("request")
        url = obj.transfer_proof_image.url
        if request:
            return request.build_absolute_uri(url)
        return url


class SettlementSerializer(serializers.ModelSerializer):
    """
    정산 전체 정보를 직렬화하는 시리얼라이저입니다.
    """

    # shares는 정산에 포함된 모든 사람별 항목을 직렬화하는 필드입니다.
    shares = SettlementShareSerializer(
        many=True,
        read_only=True,
    )
    # unconfirmed_participants는 아직 정산이 완료되지 않은 사용자 목록입니다.
    # 프론트에서 결제자에게 “미확인 사용자 리스트”를 보여줄 때 사용합니다.
    unconfirmed_participants = serializers.SerializerMethodField()
    payer_nickname = serializers.SerializerMethodField()
    payer_account_holder = serializers.SerializerMethodField()
    payer_bank_account = serializers.SerializerMethodField()

    class Meta:
        # 직렬화할 모델 클래스를 나타내는 변수입니다.
        model = Settlement
        # 포함할 필드 목록을 나타내는 리스트입니다.
        fields = [
            "id",
            "payer",
            "total_amount",
            "per_user_amount",
            "settlement_status",
            "started_at",
            "completed_at",
            "deadline_at",
            "shares",
            "unconfirmed_participants",
            "payer_nickname",
            "payer_account_holder",
            "payer_bank_account",
        ]
        # 읽기 전용 필드를 정의하는 딕셔너리입니다.
        read_only_fields = ["payer", "settlement_status", "started_at", "completed_at"]

    def get_payer_nickname(self, obj) -> str:
        if not obj.payer:
            return ""
        return obj.payer.nickname or obj.payer.email or ""

    def get_payer_account_holder(self, obj) -> str:
        if not obj.payer:
            return ""
        return obj.payer.nickname or obj.payer.email or ""

    def get_payer_bank_account(self, obj) -> str:
        if not obj.payer:
            return ""
        return obj.payer.bank_account or ""

    def get_unconfirmed_participants(self, obj):
        """
        아직 결제자 확인이 완료되지 않은 참가자들의 정보를 반환합니다.
        - participant_id
        - participant_nickname
        - transfer_status
        """
        unconfirmed_shares = obj.shares.exclude(
            transfer_status=TransferStatus.CONFIRMED_BY_PAYER
        ).select_related("participant")
        return [
            {
                "participant_id": share.participant_id,
                "participant_nickname": share.participant.nickname,
                "transfer_status": share.transfer_status,
            }
            for share in unconfirmed_shares
        ]


class MessageSerializer(serializers.ModelSerializer):
    """
    채팅 메시지를 직렬화하는 시리얼라이저입니다.
    """

    class Meta:
        # 직렬화할 모델 클래스를 나타내는 변수입니다.
        model = Message
        # 포함할 필드 목록을 나타내는 리스트입니다.
        fields = [
            "id",
            "sender_name",       # 유저명(닉네임)
            "content",           # 보낸 내용
            "sent_at",           # 보낸 시각
            "is_system_message", # 시스템 메시지 여부
        ]


class ChatRoomSerializer(serializers.ModelSerializer):
    """
    채팅방 정보를 직렬화하는 시리얼라이저입니다.
    """

    # participants는 채팅방에 속한 참여자 목록을 직렬화하는 필드입니다.
    participants = ChatParticipantSerializer(
        many=True,
        read_only=True,
    )
    # settlement는 채팅방에 연결된 정산 정보를 직렬화하는 필드입니다.
    settlement = SettlementSerializer(
        read_only=True,
    )

    class Meta:
        # 직렬화할 모델 클래스를 나타내는 변수입니다.
        model = ChatRoom
        # 포함할 필드 목록을 나타내는 리스트입니다.
        fields = [
            "id",
            "ride_post_id",
            "created_by",
            "room_status",
            "departure_time",
            "departed_at",
            "created_at",
            "updated_at",
            "participants",
            "settlement",
        ]
        # 읽기 전용 필드를 정의하는 딕셔너리입니다.
        read_only_fields = ["created_by", "room_status", "created_at", "updated_at"]


class ChatRoomCreateSerializer(serializers.ModelSerializer):
    """
    채팅방 생성 입력용 시리얼라이저입니다.

    팀 통합 스키마의 announcements/participants와 직접 연결되지 않는 로컬 구현을 고려해,
    외부 공고 ID를 ride_post_id로 받고, 생성자는 request.user로 자동 설정합니다.
    """

    # creator_nickname은 생성자가 첫 입장(OWNER)할 때 표시할 닉네임입니다.
    creator_nickname = serializers.CharField(max_length=50, required=False, allow_blank=True)

    class Meta:
        model = ChatRoom
        fields = ["id", "ride_post_id", "departure_time", "creator_nickname"]
        read_only_fields = ["id"]

    def create(self, validated_data):
        # creator_nickname은 ChatRoom 모델 필드가 아니므로 분리합니다.
        validated_data.pop("creator_nickname", None)
        return super().create(validated_data)


class KickParticipantSerializer(serializers.Serializer):
    """방장이 참여자를 강제 퇴장시킬 때 사용하는 입력 시리얼라이저입니다."""

    participant_id = serializers.IntegerField(min_value=1)


class StartSettlementSerializer(serializers.Serializer):
    """
    결제자가 정산을 시작할 때 사용하는 입력 데이터 시리얼라이저입니다.
    """

    # total_amount는 택시비 총액을 입력받는 정수 필드입니다.
    total_amount = serializers.IntegerField(min_value=1)
    # participant_ids는 1/n에 포함될 참여자 ID 목록을 입력받는 정수 리스트 필드입니다.
    participant_ids = serializers.ListField(
        child=serializers.IntegerField(min_value=1),
        allow_empty=False,
    )


class UploadProofSerializer(serializers.Serializer):
    """
    동승자가 입금 캡처를 업로드할 때 사용하는 입력 데이터 시리얼라이저입니다.
    """

    _MAX_IMAGE_BYTES = 15 * 1024 * 1024

    # image는 업로드할 이미지 파일을 나타내는 필드입니다.
    image = serializers.ImageField()

    def validate_image(self, value):
        if value.size > self._MAX_IMAGE_BYTES:
            raise serializers.ValidationError(
                "이미지는 15MB 이하여야 합니다."
            )
        return value


class ConfirmShareSerializer(serializers.Serializer):
    """
    결제자가 특정 참여자의 입금을 확인할 때 사용하는 입력 데이터 시리얼라이저입니다.
    """

    # share_id는 확인할 정산 항목의 ID를 입력받는 정수 필드입니다.
    share_id = serializers.IntegerField(min_value=1)


class SettlementHistorySerializer(serializers.ModelSerializer):
    """
    정산 히스토리 정보를 직렬화하는 시리얼라이저입니다.
    """

    class Meta:
        # 직렬화할 모델 클래스를 나타내는 변수입니다.
        model = SettlementHistory
        # 포함할 필드 목록을 나타내는 리스트입니다.
        fields = [
            "id",
            "chat_room_id_snapshot",
            "ride_post_id_snapshot",
            "payer_nickname",
            "departure_snapshot",
            "destination_snapshot",
            "total_amount",
            "per_user_amount",
            "is_confirmed",
            "created_at",
        ]
