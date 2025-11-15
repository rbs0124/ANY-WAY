from rest_framework import generics, status
from rest_framework.permissions import AllowAny # (임시) 로그인용
from rest_framework.response import Response
from django.contrib.auth import get_user_model # (임시) 유저(id=1)용
from django.db import transaction

from .models import Post, Participant
from .serializers import (
    PostListSerializer, 
    PostCreateSerializer,
    ParticipantSerializer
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
        

# --- API 3: '공고 참여' 하기 (POST) --- (흐름 5, 6)
class PostJoinView(generics.CreateAPIView):
    serializer_class = ParticipantSerializer # '빈' 시리얼라이저
    permission_classes = [AllowAny] # (임시)

    @transaction.atomic
    def create(self, request, *args, **kwargs):
        # 1. '임시' 1번 유저 가져오기
        test_user = get_temporary_test_user()
        if not test_user:
            return Response(
                {"error": "Test user (id=1) not found!"}, 
                status=status.HTTP_400_BAD_REQUEST
            )
        
        # 2. '어떤' 공고에 참여할 건지 '주소'에서 ID(pk) 가져오기
        post_id = self.kwargs.get('pk')
        try:
            # (수정) Post 모델로 '공고' 찾기
            post = Post.objects.get(id=post_id) 
        except Post.DoesNotExist:
            return Response(
                {"error": "공고를 찾을 수 없습니다."}, 
                status=status.HTTP_404_NOT_FOUND
            )

        # 3. (로직 1) '중복 참여' 체크
        if Participant.objects.filter(post=post, user=test_user).exists():
            return Response(
                {"error": "이미 참여한 공고입니다."}, 
                status=status.HTTP_400_BAD_REQUEST
            )

        # 4. (로직 2) '정원' 체크
        current_count = post.participants.count()
        if current_count >= post.max_participants:
            return Response(
                {"error": "정원이 마감되었습니다."}, 
                status=status.HTTP_400_BAD_REQUEST
            )

        # 5. (필수 작업 1) '참가자' 목록에 '추가' (DB 쓰기 1)
        Participant.objects.create(post=post, user=test_user)
        
        # 6. (필수 작업 2) '채팅방'에 '멤버'로 '추가' (DB 쓰기 2)
        # (현재 - 임시모델/진짜 멤버 추가는 생략)
        
        # 7. '성공' 응답
        return Response(
            {"message": "공고에 성공적으로 참여했습니다!"}, 
            status=status.HTTP_201_CREATED
        )