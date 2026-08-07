from rest_framework import serializers

from chatsettlement.models import ChatRoom, ChatRoomStatus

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
        room = ChatRoom.objects.filter(id=obj.target_id).first()
        if room is not None:
            return room.ride_post_id
        return None

    def get_link_info(self, obj):
        if obj.target_id is None:
            return None

        chat_types = (
            "chat",
            "payment",
            "departure_reminder",
            "departure_confirmed",
            "settlement_complete",
            "deposit_confirmed",
            "room_closed",
        )
        if obj.notification_type in chat_types:
            room = ChatRoom.objects.filter(id=obj.target_id).first()
            if room is None:
                return {
                    "status": "NOT_FOUND",
                    "message": "종료된 채팅방입니다.",
                    "target_id": obj.target_id,
                }
            if obj.notification_type == "room_closed" or room.room_status in (
                ChatRoomStatus.SETTLED,
                ChatRoomStatus.FORCE_CLOSED,
            ) or room.deleted_at is not None:
                return {
                    "status": "ENDED",
                    "message": "종료된 채팅방입니다.",
                    "target_id": obj.target_id,
                    "ride_post_id": room.ride_post_id,
                }
            return {
                "status": "ACTIVE",
                "target_id": room.id,
                "ride_post_id": room.ride_post_id,
            }

        if obj.notification_type == "system":
            from support.models import Notice

            notice = Notice.objects.filter(id=obj.target_id, is_active=True).first()
            if notice is None:
                return {
                    "status": "NOT_FOUND",
                    "message": "공지를 찾을 수 없습니다.",
                    "target_id": obj.target_id,
                }
            return {
                "status": "NOTICE",
                "target_id": notice.id,
                "title": notice.title,
            }

        if obj.notification_type == "inquiry":
            from support.models import Inquiry

            inquiry = Inquiry.objects.filter(id=obj.target_id).first()
            if inquiry is None:
                return {
                    "status": "NOT_FOUND",
                    "message": "문의를 찾을 수 없습니다.",
                    "target_id": obj.target_id,
                }
            return {
                "status": "INQUIRY",
                "target_id": inquiry.id,
                "title": inquiry.title,
            }

        return None


class DeviceTokenSerializer(serializers.Serializer):
    token = serializers.CharField(max_length=255)
    platform = serializers.ChoiceField(choices=DeviceToken.PLATFORM_CHOICES)


class DeviceTokenDeactivateSerializer(serializers.Serializer):
    token = serializers.CharField(max_length=255, required=False, allow_blank=True)
