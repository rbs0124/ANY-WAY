from rest_framework import serializers
from .models import (Post, ChatRoom, SettlementParticipant)
from django.contrib.auth import get_user_model

# (1/3) '공고 목록' 번역기 (흐름 2)
class PostListSerializer(serializers.ModelSerializer):
    author_username = serializers.ReadOnlyField(source='author.username')
    current_participants = serializers.SerializerMethodField() # '현재 인원' 계산

    class Meta:
        model = Post
        fields = [
            'id', 
            'title', 
            'author_username', 
            'created_at',
            'departure_time',
            'max_participants',
            'current_participants', 
        ]
    
    def get_current_participants(self, obj):
        # obj == Post 1개
        return obj.participants.count()


# (2/3) '공고 등록' 번역기 (흐름 4)
class PostCreateSerializer(serializers.ModelSerializer):
    chatroom_name = serializers.CharField(write_only=True) # '채팅방 이름'도 '같이' 받기

    class Meta:
        model = Post
        fields = [
            'title', 
            'content', 
            'departure_time',
            'max_participants', 
            'chatroom_name',
        ]
        
    def create(self, validated_data):
        chatroom_name = validated_data.pop('chatroom_name') # '채팅방 이름' 분리
        chatroom = ChatRoom.objects.create(name=chatroom_name) # '채팅방' 먼저 만들기
        
        # '공고' 만들 때, '방금 만든' 채팅방 '연결'
        post = Post.objects.create(
            chatroom=chatroom, 
            **validated_data
        )
        return post
    
# (3/3) '공고 참여' 번역기 (흐름 5)
class ParticipantSerializer(serializers.Serializer):
    # '참여' 버튼만 누르면 되니까 '빈' 번역기
    pass


# (7. 입금 요청) '총 요금' '입력'받을 번역기
class SettlementRequestSerializer(serializers.Serializer):
    # (흐름 1) '방장'이 '총 요금' '입력'
    total_amount = serializers.IntegerField(min_value=0)



# --- 정산 내역 조회용 번역기 ---
class SettlementListSerializer(serializers.ModelSerializer):
    # 정산 원본 정보 가져오기 (총액, 1인당 금액)
    total_amount = serializers.ReadOnlyField(source='settlement.total_amount')
    amount_per_person = serializers.ReadOnlyField(source='settlement.amount_per_person')
    
    class Meta:
        model = SettlementParticipant
        fields = ['id', 'total_amount', 'amount_per_person', 'has_paid']