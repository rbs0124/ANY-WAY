from django.contrib import admin
from .models import TaxiPost, Participant, Settlement, ChatRoom

# 1. 택시 공고 관리자
@admin.register(TaxiPost)
class TaxiPostAdmin(admin.ModelAdmin):
    # 관리자 페이지 목록에 보여줄 필드들을 지정함
    list_display = ('id', 'title', 'author', 'destination', 'boarding_time', 'status', 'current_members', 'max_members')
    # 목록에서 바로 필터링할 때 사용할 필드를 지정함
    list_filter = ('status', 'destination', 'boarding_time')
    # 목록에서 검색할 때 사용할 필드를 지정함
    search_fields = ('title', 'author__username', 'destination')

# 2. 참여자 관리자
@admin.register(Participant)
class ParticipantAdmin(admin.ModelAdmin):
    list_display = ('id', 'user', 'post', 'joined_at')

# 3. 정산 관리자
@admin.register(Settlement)
class SettlementAdmin(admin.ModelAdmin):
    list_display = ('id', 'post', 'total_amount', 'is_completed')

# 4. 채팅방 관리자
@admin.register(ChatRoom)
class ChatRoomAdmin(admin.ModelAdmin):
    list_display = ('id', 'name', 'is_active')