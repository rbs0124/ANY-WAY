from rest_framework import serializers
from django.utils import timezone
from .models import Post, Participant, Settlement, SettlementParticipant
from chatsettlement.models import ChatRoom

# 예외 처리용: 부적절한 단어 리스트
BAD_WORDS = ['바보', '멍청이', 'X발', '개X끼'] 
ALLOWED_DEPARTURE = "안양역"
ALLOWED_DESTINATIONS = {"운동장", "수리관"}

# --- 1. [참여/정산용] 보조 Serializer ---

# (1-1) 참여자 정보
class ParticipantSerializer(serializers.ModelSerializer):
    username = serializers.CharField(source='user.username', read_only=True)
    
    class Meta:
        model = Participant
        fields = ['id', 'username', 'joined_at']

# (1-2) 정산 요청용
class SettlementRequestSerializer(serializers.Serializer):
    total_amount = serializers.IntegerField(min_value=0)

# (1-3) 정산 정보 조회용
class SettlementSerializer(serializers.ModelSerializer):
    class Meta:
        model = Settlement
        fields = ['id', 'total_amount', 'amount_per_person', 'is_completed', 'created_at']

# (1-4) 정산 납부 현황용
class SettlementParticipantSerializer(serializers.ModelSerializer):
    username = serializers.CharField(source='user.username', read_only=True)

    class Meta:
        model = SettlementParticipant
        fields = ['id', 'username', 'has_paid']


# --- 2. [메인] Post Serializer --

class PostSerializer(serializers.ModelSerializer):
    author_username = serializers.CharField(source='author.username', read_only=True)
    formatted_boarding_time = serializers.DateTimeField(source='boarding_time', format="%H:%M", read_only=True)
    
    participants = ParticipantSerializer(many=True, read_only=True)
    is_joined = serializers.SerializerMethodField()
    settlement = SettlementSerializer(read_only=True)
    chatroom_id = serializers.SerializerMethodField()

    class Meta:
        model = Post
        fields = (
            'id', 
            'author_username', 
            'title', 
            'departure', 
            'destination', 
            'boarding_time', 
            'formatted_boarding_time',
            'max_members', 
            'current_members', 
            'status', 
            'created_at',
            'participants',
            'is_joined',
            'settlement',
            'chatroom_id',
        )
        read_only_fields = (
            'id', 'author_username', 'current_members', 'status', 
            'created_at', 'formatted_boarding_time', 'participants', 'is_joined', 'settlement', 'chatroom_id',
        )

    def get_is_joined(self, obj):
        request = self.context.get('request')
        if request and request.user.is_authenticated:
            return obj.participants.filter(user=request.user).exists()
        return False

    # 유효성 검사
    def validate_title(self, value):
        for word in BAD_WORDS:
            if word in value.lower():
                raise serializers.ValidationError("부적절한 단어가 포함되어있습니다.")
        return value

    def validate_boarding_time(self, value):
        if self.instance and self.instance.boarding_time == value:
            return value 
        if value < timezone.now():
            raise serializers.ValidationError("유효한 시간을 설정해 주세요. (현재 시간보다 이전입니다.)")
        return value

    def validate_departure(self, value):
        if self.instance and self.instance.departure != value:
            raise serializers.ValidationError("출발지는 수정할 수 없습니다.")
        return value
    
    def get_chatroom_id(self, obj):
        chatroom = ChatRoom.objects.filter(ride_post_id=obj.id).first()
        return chatroom.id if chatroom else None

# --- 3. [등록/수정용] 간소화된 Serializer ---
class PostCreateSerializer(serializers.ModelSerializer):
    max_members = serializers.IntegerField(
        min_value=2,
        max_value=4,
        error_messages={
            "min_value": "모집 인원은 2명 이상 4명 이하만 가능합니다.",
            "max_value": "모집 인원은 2명 이상 4명 이하만 가능합니다.",
        },
    )

    class Meta:
        model = Post
        fields = (
            'title', 'departure', 'destination', 'boarding_time', 'max_members',
        )
    
    def validate_title(self, value):
        for word in BAD_WORDS:
            if word in value.lower():
                raise serializers.ValidationError("부적절한 단어가 포함되어있습니다.")
        return value

    def validate_boarding_time(self, value):
        if value < timezone.now():
            raise serializers.ValidationError("유효한 시간을 설정해 주세요.")
        return value

    def validate_departure(self, value):
        if value.strip() != ALLOWED_DEPARTURE:
            raise serializers.ValidationError("출발지는 안양역만 선택할 수 있습니다.")
        return value

    def validate_destination(self, value):
        if value.strip() not in ALLOWED_DESTINATIONS:
            raise serializers.ValidationError("도착지는 운동장 또는 수리관만 선택할 수 있습니다.")
        return value

# --- 4. [정산 내역 조회용] ---
class SettlementListSerializer(serializers.ModelSerializer):
    total_amount = serializers.ReadOnlyField(source="settlement.total_amount")
    amount_per_person = serializers.ReadOnlyField(source="settlement.amount_per_person")
    date = serializers.SerializerMethodField()
    route = serializers.SerializerMethodField()
    start_time = serializers.SerializerMethodField()
    end_time = serializers.SerializerMethodField()
    passengers_count = serializers.SerializerMethodField()
    passengers_list = serializers.SerializerMethodField()

    class Meta:
        model = SettlementParticipant
        fields = [
            "id",
            "total_amount",
            "amount_per_person",
            "has_paid",
            "date",
            "route",
            "start_time",
            "end_time",
            "passengers_count",
            "passengers_list",
        ]

    def get_date(self, obj):
        created = obj.settlement.created_at
        local = timezone.localtime(created)
        return local.strftime("%Y.%m.%d")

    def get_route(self, obj):
        post = obj.settlement.post
        departure = (post.departure or "").strip()
        destination = (post.destination or "").strip()
        if departure and destination:
            return f"{departure} → {destination}"
        if departure:
            return departure
        if destination:
            return destination
        return "운행 경로 미확인"

    def get_start_time(self, obj):
        boarding = obj.settlement.post.boarding_time
        local = timezone.localtime(boarding)
        return local.strftime("%H:%M")

    def get_end_time(self, obj):
        created = obj.settlement.created_at
        local = timezone.localtime(created)
        return local.strftime("%H:%M")

    def get_passengers_count(self, obj):
        return obj.settlement.participants.count()

    def get_passengers_list(self, obj):
        participants = obj.settlement.participants.select_related("user").all()
        result = []
        for participant in participants:
            user = participant.user
            display_name = user.nickname or user.email
            result.append({"name": display_name, "id": display_name})
        return result