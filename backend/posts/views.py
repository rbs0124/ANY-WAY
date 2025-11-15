from rest_framework import generics
from rest_framework.permissions import AllowAny # (임시) 로그인용
from django.contrib.auth import get_user_model # (임시) 유저(id=1)용

from .models import Post
from .serializers import (
    PostListSerializer, 
    PostCreateSerializer
)

# (임시) '1번 유저(admin)' 강제 소환
def get_temporary_test_user():
    try:
        return get_user_model().objects.get(id=1)
    except get_user_model().DoesNotExist:
        return None

# --- API 1: '공고 목록' 보기 (GET) --- (흐름 2)
class PostListView(generics.ListAPIView):
    queryset = Post.objects.filter(chatroom__is_active=True).order_by('-created_at')
    serializer_class = PostListSerializer
    permission_classes = [AllowAny] # (임시)


# --- API 2: '공고 등록' 하기 (POST) --- (흐름 4)
class PostCreateView(generics.CreateAPIView):
    queryset = Post.objects.all()
    serializer_class = PostCreateSerializer
    permission_classes = [AllowAny] # (임시)

    def perform_create(self, serializer):
        test_user = get_temporary_test_user()
        if test_user:
            serializer.save(author=test_user) # '1번 유저(admin)'를 '작성자'로 지정
        else:
            raise Exception("Test user (id=1) not found!")