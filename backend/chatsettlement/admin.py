# chatsettlement/admin.py
# 관리자(admin) 사이트에 도메인 모델들을 등록하는 파일입니다.

from django.contrib import admin  # 관리자 사이트 모듈
from .models import (
    ChatRoom,
    ChatParticipant,
    Settlement,
    SettlementShare,
    SettlementHistory,
    Message,
)


# ChatRoom 모델을 관리자 사이트에 등록합니다.
@admin.register(ChatRoom)
class ChatRoomAdmin(admin.ModelAdmin):
    # list_display는 관리자 목록 화면에 표시할 필드 목록입니다.
    list_display = ["id", "ride_post_id", "created_by", "room_status", "departure_time"]
    # search_fields는 검색에 사용할 필드 목록입니다.
    search_fields = ["ride_post_id", "created_by__username"]


# ChatParticipant 모델을 관리자 사이트에 등록합니다.
@admin.register(ChatParticipant)
class ChatParticipantAdmin(admin.ModelAdmin):
    # list_display는 관리자 목록 화면에 표시할 필드 목록입니다.
    list_display = ["id", "chat_room", "nickname", "role", "can_leave"]
    # search_fields는 검색에 사용할 필드 목록입니다.
    search_fields = ["nickname", "chat_room__id"]


# Settlement 모델을 관리자 사이트에 등록합니다.
@admin.register(Settlement)
class SettlementAdmin(admin.ModelAdmin):
    # list_display는 관리자 목록 화면에 표시할 필드 목록입니다.
    list_display = ["id", "chat_room", "payer", "total_amount", "settlement_status"]
    # search_fields는 검색에 사용할 필드 목록입니다.
    search_fields = ["chat_room__id", "payer__username"]


# SettlementShare 모델을 관리자 사이트에 등록합니다.
@admin.register(SettlementShare)
class SettlementShareAdmin(admin.ModelAdmin):
    # list_display는 관리자 목록 화면에 표시할 필드 목록입니다.
    list_display = ["id", "settlement", "participant", "amount", "transfer_status"]
    # search_fields는 검색에 사용할 필드 목록입니다.
    search_fields = ["participant__nickname"]


# Message 모델을 관리자 사이트에 등록합니다.
@admin.register(Message)
class MessageAdmin(admin.ModelAdmin):
    # list_display는 관리자 목록 화면에 표시할 필드 목록입니다.
    list_display = ["id", "chat_room", "sender_name", "sent_at", "is_system_message"]
    # search_fields는 검색에 사용할 필드 목록입니다.
    search_fields = ["sender_name", "chat_room__id", "content"]


# SettlementHistory 모델을 관리자 사이트에 등록합니다.
@admin.register(SettlementHistory)
class SettlementHistoryAdmin(admin.ModelAdmin):
    # list_display는 관리자 목록 화면에 표시할 필드 목록입니다.
    list_display = [
        "id",
        "user",
        "chat_room_id_snapshot",
        "ride_post_id_snapshot",
        "payer_nickname",
        "total_amount",
        "per_user_amount",
        "is_confirmed",
    ]
    # search_fields는 검색에 사용할 필드 목록입니다.
    search_fields = ["user__username", "chat_room_id_snapshot", "ride_post_id_snapshot"]
