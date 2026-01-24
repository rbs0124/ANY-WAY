from django.contrib import admin
from .models import Post, Participant, ChatRoom

@admin.register(Post)
class PostAdmin(admin.ModelAdmin):
    # status, destination, departure_time are fields we added/kept
    list_display = (
        "id",
        "title",
        "author",
        "destination",
        "departure_time",
        "status",
        "max_participants",
    )
    list_filter = ("status", "destination")
    search_fields = ("title", "author__username", "destination")


admin.site.register(Participant)
admin.site.register(ChatRoom)
#admin.site.register(Settlement)
#admin.site.register(SettlementParticipant)
