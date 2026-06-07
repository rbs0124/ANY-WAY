from rest_framework import serializers

from chatsettlement.models import ChatRoom, ChatRoomStatus

from .models import Notification


class NotificationSerializer(serializers.ModelSerializer):
    link_info = serializers.SerializerMethodField()
    ride_post_id = serializers.SerializerMethodField()

    class Meta:
        model = Notification
        fields = [
            "id",
            "message",
            "is_read",
            "created_at",
            "notification_type",
            "target_id",
            "ride_post_id",
            "link_info",
        ]

    def get_ride_post_id(self, obj):
        if obj.target_id is None:
            return None
        room = ChatRoom.objects.filter(id=obj.target_id).first()
        if room is not None:
            return room.ride_post_id
        return None

    def get_link_info(self, obj):
        if obj.target_id is None:
            return None

        if obj.notification_type in ("chat", "payment", "departure_reminder"):
            room = ChatRoom.objects.filter(id=obj.target_id).first()
            if room is None:
                return {
                    "status": "NOT_FOUND",
                    "message": "종료된 채팅방입니다.",
                    "target_id": obj.target_id,
                }
            if room.room_status in (
                ChatRoomStatus.SETTLED,
                ChatRoomStatus.FORCE_CLOSED,
            ) or room.deleted_at is not None:
                return {
                    "status": "ENDED",
                    "message": "종료된 채팅방입니다.",
                    "target_id": obj.target_id,
                }
            return {
                "status": "ACTIVE",
                "target_id": room.id,
                "ride_post_id": room.ride_post_id,
            }

        return None
