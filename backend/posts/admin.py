from django.contrib import admin
from .models import Post, Participant, ChatRoom

# "관리자 페이지에 이 3개 모델 등록"
admin.site.register(Post)
admin.site.register(Participant)
admin.site.register(ChatRoom)