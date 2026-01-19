from django.utils import timezone
from rest_framework import serializers

from .models import ChatRoom, Post

# 예외 처리용: 부적절한 단어 리스트
BAD_WORDS = ["바보", "멍청이", "X발", "개X끼"]


# (1/3) '공고 목록' 번역기 (흐름 2)
class PostListSerializer(serializers.ModelSerializer):
    author_username = serializers.ReadOnlyField(source="author.username")
    current_participants = serializers.SerializerMethodField()  # '현재 인원' 계산
    formatted_departure_time = serializers.DateTimeField(
        source="departure_time", format="%H:%M", read_only=True
    )

    class Meta:
        model = Post
        fields = [
            "id",
            "title",
            "author_username",
            "created_at",
            "departure_time",
            "formatted_departure_time",
            "max_participants",
            "current_participants",
            "departure",
            "destination",
            "status",
        ]

    def get_current_participants(self, obj):
        # obj == Post 1개
        return obj.participants.count()


# (2/3) '공고 등록' 번역기 (흐름 4)
class PostCreateSerializer(serializers.ModelSerializer):
    chatroom_name = serializers.CharField(
        write_only=True
    )  # '채팅방 이름'도 '같이' 받기

    class Meta:
        model = Post
        fields = [
            "title",
            "content",
            "departure_time",
            "max_participants",
            "chatroom_name",
            "departure",
            "destination",
        ]

    # 예외 처리 (수정/등록): 부적절한 글 (제목)
    def validate_title(self, value):
        for word in BAD_WORDS:
            if word in value.lower():
                raise serializers.ValidationError("부적절한 단어가 포함되어있습니다.")
        return value

    # 예외 처리 (등록): 현 시간보다 이전 시간 설정
    def validate_departure_time(self, value):
        if self.instance and self.instance.departure_time == value:
            return value

        if value < timezone.now():
            raise serializers.ValidationError(
                "유효한 시간을 설정해주세요. (현재 시간보다 이전입니다.)"
            )
        return value

    def validate_departure(self, value):
        if self.instance and self.instance.departure != value:
            raise serializers.ValidationError("출발지는 수정할 수 없습니다.")
        return value

    def create(self, validated_data):
        chatroom_name = validated_data.pop("chatroom_name")  # '채팅방 이름' 분리
        chatroom = ChatRoom.objects.create(name=chatroom_name)  # '채팅방' 먼저 만들기

        # '공고' 만들 때, '방금 만든' 채팅방 '연결'
        post = Post.objects.create(chatroom=chatroom, **validated_data)
        return post


# (3/3) '공고 참여' 번역기 (흐름 5)
class ParticipantSerializer(serializers.Serializer):
    # '참여' 버튼만 누르면 되니까 '빈' 번역기
    pass


# (7. 입금 요청) '총 요금' '입력'받을 번역기
class SettlementRequestSerializer(serializers.Serializer):
    # (흐름 1) '방장'이 '총 요금' '입력'
    total_amount = serializers.IntegerField(min_value=0)


# --- [추가] 상세 조회용 Serializer ---

class PostParticipantSerializer(serializers.ModelSerializer):
    username = serializers.CharField(source='user.username', read_only=True)

    class Meta:
        model = Post
        # Participant model needs to be imported? No, model=Participant
        # But import is tricky. Let's assume Participant is imported or use string 'posts.Participant'
        fields = ['id', 'username']

class PostSerializer(serializers.ModelSerializer):
    author_username = serializers.CharField(source='author.username', read_only=True)
    formatted_departure_time = serializers.DateTimeField(source='departure_time', format="%H:%M", read_only=True)
    is_joined = serializers.SerializerMethodField()
    current_participants = serializers.SerializerMethodField()

    class Meta:
        model = Post
        fields = (
            'id',
            'author_username',
            'title',
            'departure',
            'destination',
            'departure_time',
            'formatted_departure_time',
            'max_participants',
            'current_participants',
            'status',
            'created_at',
            'is_joined',
        )
        read_only_fields = fields

    def get_is_joined(self, obj):
        request = self.context.get('request')
        if request and request.user.is_authenticated:
            return obj.participants.filter(user=request.user).exists()
        return False

    def get_current_participants(self, obj):
        return obj.participants.count()


class AutoChatroomPostCreateSerializer(serializers.ModelSerializer):
    class Meta:
        model = Post
        fields = [
            'title', 'content', 'departure_time', 'max_participants', 
            'departure', 'destination'
        ]

    def validate_title(self, value):
        for word in BAD_WORDS:
            if word in value.lower():
                raise serializers.ValidationError("부적절한 단어가 포함되어있습니다.")
        return value

    def validate_departure_time(self, value):
        if value < timezone.now():
            raise serializers.ValidationError("유효한 시간을 설정해주세요.")
        return value
