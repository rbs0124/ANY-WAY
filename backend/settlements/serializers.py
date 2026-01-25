from rest_framework import serializers
from .models import Settlement, SettlementParticipant
from django.contrib.auth import get_user_model

# User 모델의 username만 간단히 가져오는 Serializer
class SimpleUserSerializer(serializers.ModelSerializer):
    class Meta:
        model = get_user_model()
        fields = ['username', 'id'] # 유저 이름과 ID만


# "정산 인원 및 체크" 번역기
class SettlementParticipantSerializer(serializers.ModelSerializer):
    # user 필드를 위에서 만든 SimpleUserSerializer로 보여줌
    user = SimpleUserSerializer(read_only=True) 
    
    class Meta:
        model = SettlementParticipant
        fields = ['user', 'amount_to_pay', 'has_paid'] # 스펙의 "인원 정보" + "체크"


# "이전 정산 내역" (최종) 번역기
class SettlementSerializer(serializers.ModelSerializer):
    # "정산 인원 및 체크"를 이 안에 '포함'시켜서 보여줌 (Nested Serializer)
    participants = SettlementParticipantSerializer(many=True, read_only=True)

    class Meta:
        model = Settlement
        fields = ['id', 'title', 'total_amount', 'created_at', 'participants'] # 스펙의 "이전 정산 내역" + "인원/체크 정보"