from django.contrib import admin
# ★ 우리가 만든 모델 4개 전부 가져오기 (TaxiPost -> Post로 변경)
from .models import Post, Participant, Settlement, SettlementParticipant, ChatRoom

# 1. 공고 관리 (Post)
@admin.register(Post)
class PostAdmin(admin.ModelAdmin):
    # 관리자 목록에 보여줄 칼럼들
    list_display = ('id', 'title', 'author', 'departure_time', 'max_participants', 'created_at')
    # 클릭해서 들어갈 수 있는 링크 설정
    list_display_links = ('id', 'title')
    # 검색창 (제목, 작성자 이름으로 검색)
    search_fields = ('title', 'author__username')
    # 필터 (출발 시간 기준)
    list_filter = ('departure_time',)

# 2. 참여자 관리 (Participant)
@admin.register(Participant)
class ParticipantAdmin(admin.ModelAdmin):
    list_display = ('id', 'post', 'user', 'joined_at')
    list_filter = ('post',) # 공고별로 모아보기 가능

# 3. 정산 관리 (Settlement)
@admin.register(Settlement)
class SettlementAdmin(admin.ModelAdmin):
    list_display = ('id', 'post', 'total_amount', 'amount_per_person', 'is_completed')

# 4. 정산 납부 내역 관리 (SettlementParticipant)
@admin.register(SettlementParticipant)
class SettlementParticipantAdmin(admin.ModelAdmin):
    list_display = ('id', 'settlement', 'user', 'has_paid')
    list_filter = ('has_paid',) # '돈 낸 사람 / 안 낸 사람' 필터링 가능
    list_editable = ('has_paid',) # 목록에서 바로 '납부 체크' 수정 가능하게

# 5. 채팅방 관리 (ChatRoom) - 임시지만 있으면 좋음
@admin.register(ChatRoom)
class ChatRoomAdmin(admin.ModelAdmin):
    list_display = ('id', 'name', 'is_active')