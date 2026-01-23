from django.contrib.auth import get_user_model  # (임시) 유저(id=1)용
from django.db import transaction
from rest_framework import generics, status
from rest_framework.permissions import AllowAny  # (임시) 로그인용
from rest_framework.response import Response
from rest_framework import serializers

from notifications.models import Notification
from users.models import UserNotificationSettings

from .models import Participant, Post
from settlements.models import Settlement, SettlementParticipant
from .serializers import (
    ParticipantSerializer,
    PostCreateSerializer,
    PostListSerializer,
)
from settlements.serializers import SettlementRequestSerializer


# (임시) '1번 유저(admin)' 강제 소환
def get_temporary_test_user():
    try:
        return get_user_model().objects.get(username="min")
    except get_user_model().DoesNotExist:
        return None


# --- API 1: '공고 목록' 보기 (GET) --- (흐름 2)
class PostListView(generics.ListAPIView):
    queryset = Post.objects.filter(chatroom__is_active=True).order_by("-created_at")
    serializer_class = PostListSerializer
    permission_classes = [AllowAny]  # (임시)


# --- API 2: '공고 등록' 하기 (POST) --- (흐름 4)
class PostCreateView(generics.CreateAPIView):
    queryset = Post.objects.all()
    serializer_class = PostCreateSerializer
    permission_classes = [AllowAny]  # (임시)

    def perform_create(self, serializer):
        test_user = get_temporary_test_user()
        if test_user:
            serializer.save(author=test_user)  # '1번 유저(admin)'를 '작성자'로 지정
        else:
            raise Exception("Test user (id=1) not found!")


# --- API 3: '공고 참여' 하기 (POST) --- (흐름 5, 6)
class PostJoinView(generics.CreateAPIView):
    serializer_class = ParticipantSerializer  # '빈' 시리얼라이저
    permission_classes = [AllowAny]  # (임시)

    @transaction.atomic
    def create(self, request, *args, **kwargs):
        # 1. '임시' 1번 유저 가져오기
        test_user = get_temporary_test_user()
        if not test_user:
            return Response(
                {"error": "Test user (id=1) not found!"},
                status=status.HTTP_400_BAD_REQUEST,
            )

        # 2. '어떤' 공고에 참여할 건지 '주소'에서 ID(pk) 가져오기
        post_id = self.kwargs.get("pk")
        try:
            # (수정) Post 모델로 '공고' 찾기
            post = Post.objects.get(id=post_id)
        except Post.DoesNotExist:
            return Response(
                {"error": "공고를 찾을 수 없습니다."}, status=status.HTTP_404_NOT_FOUND
            )

        # 3. (로직 1) '중복 참여' 체크
        if Participant.objects.filter(post=post, user=test_user).exists():
            return Response(
                {"error": "이미 참여한 공고입니다."}, status=status.HTTP_400_BAD_REQUEST
            )

        # 4. (로직 2) '정원' 체크
        current_count = post.participants.count()
        if current_count >= post.max_participants:
            return Response(
                {"error": "정원이 마감되었습니다."}, status=status.HTTP_400_BAD_REQUEST
            )

        # 5. (필수 작업 1) '참가자' 목록에 '추가' (DB 쓰기 1)
        Participant.objects.create(post=post, user=test_user)

        # 6. (필수 작업 2) '채팅방'에 '멤버'로 '추가' (DB 쓰기 2)
        # (현재 - 임시모델/진짜 멤버 추가는 생략)

        # 7. 방장이랑 다른 참가자들 '전부' 찾기
        # ( '임시'로 '1번 유저(author)' + '방금 참여한 유저(test_user)' 제외)
        all_members = (
            get_user_model()
            .objects.filter(joined_posts__post=post)
            .exclude(id=test_user.id)
        )  # '방금' 참여한 나는 제외

        # 8. '알림' 메시지 만들기 (스펙 2)
        # ( '[학번]'은 '임시'로 'username'으로 대체)
        message = (
            f"[{test_user.username}]님이 채팅방에 입장하셨습니다. "
            f"({current_count + 1} / {post.max_participants})"
        )

        # 9. '모든' 방 멤버에게 '알림' DB 1개씩 '생성'
        for member in all_members:
            # (예외처리: 알림 거부) "이 사람이 '참여/이탈' 알림 '켰는지' 확인"
            # (get_or_create: 설정이 없으면 기본값(True)으로 자동 생성)
            settings, created = UserNotificationSettings.objects.get_or_create(
                user=member
            )

            if settings.allow_joins_leaves:  # '켠' 사람한테만
                Notification.objects.create(
                    user=member,  # '알림 받는 사람' = 방 멤버
                    message=message,
                    notification_type="chat",  # 알림 종류
                    target_id=post.chatroom.id,  # 채팅방 ID
                )

        # 10. '성공' 응답
        return Response(
            {"message": "공고에 성공적으로 참여했습니다!"},
            status=status.HTTP_201_CREATED,
        )


# --- API 4: '공고 이탈' 하기 (POST) --- (3. 이탈 알림 포함)
class PostLeaveView(generics.CreateAPIView):
    serializer_class = ParticipantSerializer  # '빈' 시리얼라이저 (재사용)
    permission_classes = [AllowAny]  # (임시)

    @transaction.atomic
    def create(self, request, *args, **kwargs):
        # 1. '임시' 1번 유저(admin/yoon) 가져오기
        test_user = get_temporary_test_user()
        if not test_user:
            return Response(
                {"error": "Test user (id=1) not found!"},
                status=status.HTTP_400_BAD_REQUEST,
            )

        # 2. '공고' 찾기
        post_id = self.kwargs.get("pk")
        try:
            post = Post.objects.get(id=post_id)
        except Post.DoesNotExist:
            return Response(
                {"error": "공고를 찾을 수 없습니다."}, status=status.HTTP_404_NOT_FOUND
            )

        # 3. (로직) '참여'했는지 '체크'
        try:
            participant = Participant.objects.get(post=post, user=test_user)
        except Participant.DoesNotExist:
            return Response(
                {"error": "참여하지 않은 공고입니다."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        # 4. (필수 작업 1) '참가자' 목록에서 '삭제' (DB 쓰기 1)
        participant.delete()

        # 5. (필수 작업 2) '채팅방' 멤버에서 '삭제' (DB 쓰기 2) (생략)

        # --- ( 3. '이탈 알림' 로직 추가) ---
        # 6. '방장'이랑 '다른' 참가자들 '전부' 찾기
        all_members = (
            get_user_model()
            .objects.filter(joined_posts__post=post)
            .exclude(id=test_user.id)
        )  # '방금' 이탈한 '나'는 제외

        # 7. '알림' 메시지 만들기 (스펙 3)
        current_count = post.participants.count()  # '삭제'된 후의 '현재' 인원
        message = (
            f"[{test_user.username}]님이 채팅방에서 퇴장하셨습니다. "
            f"({current_count} / {post.max_participants})"
        )

        # 8. '모든' 방 멤버에게 '알림' DB 1개씩 '생성'
        for member in all_members:
            # (예외처리: 알림 거부)
            settings, created = UserNotificationSettings.objects.get_or_create(
                user=member
            )

            if settings.allow_joins_leaves:  # '켠' 사람한테만
                Notification.objects.create(
                    user=member,
                    message=message,
                    notification_type="chat",
                    target_id=post.chatroom.id,
                )

        # 9. '성공' 응답
        return Response(
            {"message": "공고에서 성공적으로 이탈했습니다."},
            status=status.HTTP_200_OK,  # (201 (생성) 대신 200 (성공) or 204 (내용 없음))
        )


# --- API 5: '입금 요청' 하기 (POST) --- (7. 입금 요청 알림 '포함')
class PostRequestPaymentView(generics.CreateAPIView):
    serializer_class = SettlementRequestSerializer  # '총 요금' 번역기
    permission_classes = [AllowAny]  # (임시)

    @transaction.atomic
    def create(self, request, *args, **kwargs):
        # 1. '임시' 1번 유저(admin/yoon) 가져오기
        test_user = get_temporary_test_user()
        if not test_user:
            return Response(
                {"error": "Test user (id=1) not found!"},
                status=status.HTTP_400_BAD_REQUEST,
            )

        # 2. '공고' 찾기
        post_id = self.kwargs.get("pk")
        try:
            post = Post.objects.get(id=post_id)
        except Post.DoesNotExist:
            return Response(
                {"error": "공고를 찾을 수 없습니다."}, status=status.HTTP_404_NOT_FOUND
            )

        # 3. (로직 1) '방장' (Author)이 '맞는지' '체크' (방장만)
        if post.author != test_user:
            return Response(
                {"error": "공고의 '방장'만 입금 요청을 할 수 있습니다."},
                status=status.HTTP_403_FORBIDDEN,  # 403 (권한 없음)
            )

        # 4. (로직 2) '이미' '정산' '시작'했는지 '체크'
        if Settlement.objects.filter(post=post).exists():
            return Response(
                {"error": "이미 입금 요청을 보냈습니다."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        # 5. '총 요금' (JSON) '번역'하기
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)  # '유효성' 검사
        total_amount = serializer.validated_data["total_amount"]

        # 6. '참가자' '숫자' 세기
        participants_count = post.participants.count()
        if participants_count == 0:
            return Response(
                {"error": "참가자가 없어 정산할 수 없습니다."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        # 7. (흐름 2) '1/N' '계산'하기
        amount_per_person = round(total_amount / participants_count)  # '반올림'

        # 8. (필수 작업 1) '정산' (Settlement) DB '생성'
        settlement = Settlement.objects.create(
            post=post, total_amount=total_amount, amount_per_person=amount_per_person
        )

        # 9. (필수 작업 2) '참가자'들 '전부' 찾기
        all_participants = post.participants.all()

        # 10. (필수 작업 3) '정산 참가자' DB 복사/생성
        for participant in all_participants:
            SettlementParticipant.objects.create(
                settlement=settlement,
                user=participant.user,
                has_paid=False,  # (아직 '돈' 안 냄)
            )

        # --- ( 7. '입금 요청 알림' 로직 '추가') ---
        # 11. '알림' 메시지 만들기 (스펙 7)
        # ([계좌]는 '임시'로 '방장'의 'username'으로 대체)
        message = (
            f"1인당 {amount_per_person}원 입금 요청 / "
            f"계좌: {post.author.username} (임시 계좌)"
        )

        # 12. 모든 참가자(방장 제외) 에게 '알림' '생성'
        for participant in all_participants:
            # (주요 출력: '방장 빼고' 참여자만)
            if participant.user == post.author:
                continue  # '방장'은 건너뛰기

            # (예외처리: 알림 거부)
            settings, created = UserNotificationSettings.objects.get_or_create(
                user=participant.user
            )

            if settings.allow_payment:  # '입금' 알림 '켠' 사람한테만
                Notification.objects.create(
                    user=participant.user,
                    message=message,
                    notification_type="payment",  # '알림 종류' (새로 추가)
                    target_id=post.chatroom.id,  # '채팅방 ID'
                )

        # 13. '성공' 응답!
        return Response(
            {
                "message": f"총 {total_amount}원 (1인당 {amount_per_person}원) 정산을 시작합니다."
            },
            status=status.HTTP_201_CREATED,
        )


from .permissions import IsAuthorOrReadOnly


# --- API 6: '공고 상세/수정/삭제' (GET, PATCH, DELETE) ---
class PostDetailView(generics.RetrieveUpdateDestroyAPIView):
    queryset = Post.objects.all()
    permission_classes = [IsAuthorOrReadOnly]

    def get_serializer_class(self):
        if self.request.method == "GET":
            return PostListSerializer
        return PostCreateSerializer

    def update(self, request, *args, **kwargs):
        try:
            partial = kwargs.pop("partial", True)
            instance = self.get_object()
            serializer = self.get_serializer(
                instance, data=request.data, partial=partial
            )
            serializer.is_valid(raise_exception=True)
            self.perform_update(serializer)
            return Response(
                {"message": "공고가 수정되었습니다.", "data": serializer.data},
                status=status.HTTP_200_OK,
            )
        except serializers.ValidationError as e:
            return Response(e.detail, status=status.HTTP_400_BAD_REQUEST)

    def destroy(self, request, *args, **kwargs):
        instance = self.get_object()
        if instance.status != "OPEN":
            return Response(
                {"message": "마감된 공고는 삭제할 수 없습니다."},
                status=status.HTTP_403_FORBIDDEN,
            )
        self.perform_destroy(instance)
        return Response(
            {"message": "공고가 삭제되었습니다."}, status=status.HTTP_200_OK
        )
