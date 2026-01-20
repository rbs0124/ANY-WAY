from rest_framework import serializers
from posts.models import PostSettlement, PostSettlementParticipant

class PostSettlementSerializer(serializers.ModelSerializer):
    class Meta:
        model = PostSettlement
        fields = ['id', 'total_amount', 'amount_per_person', 'is_completed', 'created_at']

class PostSettlementParticipantSerializer(serializers.ModelSerializer):
    username = serializers.CharField(source='user.username', read_only=True)

    class Meta:
        model = PostSettlementParticipant
        fields = ['id', 'username', 'has_paid']

class PostSettlementListSerializer(serializers.ModelSerializer):
    # 정산 원본 정보 가져오기 (총액, 1인당 금액)
    total_amount = serializers.ReadOnlyField(source='settlement.total_amount')
    amount_per_person = serializers.ReadOnlyField(source='settlement.amount_per_person')
    
    # 공고 제목 가져오기
    post_title = serializers.ReadOnlyField(source='settlement.post.title')

    class Meta:
        model = PostSettlementParticipant
        fields = ['id', 'post_title', 'total_amount', 'amount_per_person', 'has_paid']
