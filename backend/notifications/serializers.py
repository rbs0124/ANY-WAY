from rest_framework import serializers

from .models import DeviceToken, Notification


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
        from chatsettlement.models import ChatRoom

        room = ChatRoom.objects.filter(id=obj.target_id).first()
        if room is not None:
            return room.ride_post_id
        return None

    def get_link_info(self, obj):
        if obj.target_id is None:
            return None

        from chatsettlement.models import ChatRoom, ChatRoomStatus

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


class DeviceTokenSerializer(serializers.Serializer):
    token = serializers.CharField(max_length=255)
    platform = serializers.ChoiceField(choices=DeviceToken.PLATFORM_CHOICES)


class DeviceTokenDeactivateSerializer(serializers.Serializer):
    token = serializers.CharField(max_length=255, required=False, allow_blank=True)
