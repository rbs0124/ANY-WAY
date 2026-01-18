from rest_framework import serializers
from django.apps import apps # 'chat' 앱 모델을 '미래'에서 땡겨오려고
from .models import Notification

class NotificationSerializer(serializers.ModelSerializer):
    
    # "예외처리"를 위한 '가짜' 필드 추가
    # "링크 정보" (e.g., "종료된 채팅방입니다.")
    link_info = serializers.SerializerMethodField()

    class Meta:
        model = Notification
        fields = [
            'id', 
            'message', 
            'is_read', 
            'created_at', 
            'notification_type',
            'target_id',
            'link_info' # '가짜' 필드도 포함
        ]

    def get_link_info(self, obj):
        # obj == Notification 1개
        if obj.notification_type == 'chat' and obj.target_id:
            try:
                # 1. (미래 땡겨오기) 'chat' 앱의 'ChatRoom' 모델을 '가져온다'고 '가정'
                # (이러면 'chat' 앱이 '아직' 없어도 에러가 안 남!)
                ChatRoom = apps.get_model('chat', 'ChatRoom')
            except LookupError:
                # (예외처리 1) 'chat' 앱 자체가 없음
                return {'status': 'NOT_FOUND', 'message': '채팅방 앱을 찾을 수 없습니다.'}
            
                
            # 2. 'target_id'로 채팅방을 '진짜' 찾아봄 (.get() 대신 .filter().first())
            room = ChatRoom.objects.filter(id=obj.target_id).first()
                
            if room:
                # 3. '찾았으면' -> 상태 확인
                if getattr(room, 'is_active', True): # 'is_active' 필드가 '있으면' 쓰고, '없으면' 일단 True로 '가정'
                    return {'status': 'ACTIVE', 'target_id': room.id}
                else:
                    # (예외처리 2) 채팅방이 '종료됨'
                    return {'status': 'ENDED', 'message': '종료된 채팅방입니다.'}
            else:
                # 4. '못 찾았으면' (삭제됨)
                # (예외처리 3) 채팅방 '데이터'가 없음
                return {'status': 'NOT_FOUND', 'message': '채팅방을 찾을 수 없습니다.'}
        
        # 'chat' 타입이 아니면 걍 링크 없음 (null)
        return None