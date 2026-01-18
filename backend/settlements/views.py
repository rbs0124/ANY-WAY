from django.contrib.auth import get_user_model
from django.db import transaction
from django.utils import timezone
from django_filters.rest_framework import DjangoFilterBackend
from rest_framework import generics, permissions, serializers, status
from rest_framework.response import Response

# [알림 관련 모델 가져오기]
from notifications.models import Notification
from posts.filters import TaxiPostFilter

# [모델 & 시리얼라이저 가져오기]
from posts.models import (
    ChatRoom,
    Participant,
    Settlement,
    SettlementParticipant,
    TaxiPost,
)
from posts.permissions import IsAuthorOrReadOnly
from posts.serializers import (
    ParticipantSerializer,
    PostCreateSerializer,
    SettlementListSerializer,
    SettlementRequestSerializer,
    TaxiPostSerializer,
)
from users.models import UserNotificationSettings

User = get_user_model()


# =========================================================
# 1. 공고 CRUD (기반: feature/post)
# =========================================================


# --- 1-1. 공고 목록 조회 (List) ---
class TaxiPostListView(generics.ListAPIView):
    serializer_class = TaxiPostSerializer
    filter_backends = [DjangoFilterBackend]
    filterset_class = TaxiPostFilter

    def get_queryset(self):
        # 모집 중 + 미래 시간인 것만 조회
        return TaxiPost.objects.filter(boarding_time__gte=timezone.now()).order_by(
            "boarding_time"
        )

    def list(self, request, *args, **kwargs):
        queryset_filtered = self.filter_queryset(self.get_queryset())

        if not queryset_filtered.exists():
            return Response(
                {"message": "등록된 공고가 없습니다. 새로운 공고를 등록해보세요!"},
                status=status.HTTP_200_OK,
            )

        serializer = self.get_serializer(queryset_filtered, many=True)
        return Response(
            {
                "message": "택시팟 공고 목록입니다.",
                "count": queryset_filtered.count(),
                "results": serializer.data,
            },
            status=status.HTTP_200_OK,
        )


# --- 1-2. 공고 등록 (Create) ---
class TaxiPostCreateView(generics.CreateAPIView):
    queryset = TaxiPost.objects.all()
    serializer_class = PostCreateSerializer
    permission_classes = [permissions.IsAuthenticated]  # 로그인 필수

    @transaction.atomic
    def perform_create(self, serializer):
        user = self.request.user

        # [추가] 채팅방도 같이 생성해서 연결
        # (채팅방이 없으면 나중에 알림 보낼 때 에러 남)
        chatroom = ChatRoom.objects.create(
            name=f"{serializer.validated_data.get('title')}의 채팅방"
        )

        post = serializer.save(author=user, chatroom=chatroom)

        # [추가] 작성자는 자동으로 '참여자'에 포함
        Participant.objects.create(post=post, user=user)

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        try:
            serializer.is_valid(raise_exception=True)

            # 중복 공고 방지
            existing_open_post = TaxiPost.objects.filter(
                author=request.user, boarding_time__gte=timezone.now()
            ).exists()
            if existing_open_post:
                raise serializers.ValidationError(
                    {"non_field_errors": "이미 모집 중인 공고가 있습니다."}
                )

            self.perform_create(serializer)
            return Response(
                {"message": "공고가 등록되었습니다.", "data": serializer.data},
                status=status.HTTP_201_CREATED,
            )
        except Exception as e:
            return Response({"message": str(e)}, status=status.HTTP_400_BAD_REQUEST)


# --- 1-3. 공고 상세/수정/삭제 (Detail/Update/Delete) ---
class TaxiPostDetailUpdateDeleteView(generics.RetrieveUpdateDestroyAPIView):
    queryset = TaxiPost.objects.all()
    permission_classes = [permissions.IsAuthenticated, IsAuthorOrReadOnly]
    lookup_field = "pk"

    def get_serializer_class(self):
        if self.request.method == "GET":
            return TaxiPostSerializer
        return PostCreateSerializer

    def update(self, request, *args, **kwargs):
        response = super().update(request, *args, **kwargs)
        return Response(
            {"message": "공고가 수정되었습니다.", "data": response.data},
            status=status.HTTP_200_OK,
        )

    def destroy(self, request, *args, **kwargs):
        instance = self.get_object()
        if instance.boarding_time < timezone.now():
            return Response(
                {"message": "마감된 공고는 삭제할 수 없습니다."},
                status=status.HTTP_403_FORBIDDEN,
            )

        self.perform_destroy(instance)
        return Response(
            {"message": "공고가 삭제되었습니다."}, status=status.HTTP_200_OK
        )


# =========================================================
# 2. 참여 및 정산
# =========================================================


# --- 2-1. 공고 참여 (Join) ---
class TaxiPostJoinView(generics.CreateAPIView):
    serializer_class = ParticipantSerializer
    permission_classes = [permissions.IsAuthenticated]  # 로그인 필수

    @transaction.atomic
    def create(self, request, *args, **kwargs):
        user = request.user  # 현재 로그인한 사람
        post_id = self.kwargs.get("pk")

        try:
            post = TaxiPost.objects.get(id=post_id)
        except TaxiPost.DoesNotExist:
            return Response(
                {"error": "공고를 찾을 수 없습니다."}, status=status.HTTP_404_NOT_FOUND
            )

        # 1. 중복 참여 체크
        if Participant.objects.filter(post=post, user=user).exists():
            return Response(
                {"error": "이미 참여한 공고입니다."}, status=status.HTTP_400_BAD_REQUEST
            )

        # 2. 정원 체크 (max_members 사용)
        if post.participants.count() >= post.max_members:
            return Response(
                {"error": "정원이 마감되었습니다."}, status=status.HTTP_400_BAD_REQUEST
            )

        # 3. 참여 처리
        Participant.objects.create(post=post, user=user)

        # 4. 현재 인원 업데이트 (DB 필드도 갱신)
        post.current_members = post.participants.count()
        if post.current_members >= post.max_members:
            post.status = "FULL"
        post.save()

        # 5. 알림 전송 (나를 제외한 기존 멤버들에게)
        members_to_notify = [p.user for p in post.participants.all() if p.user != user]
        message = f"[{user.username}]님이 합류했습니다. ({post.current_members}/{post.max_members})"

        for member in members_to_notify:
            settings, _ = UserNotificationSettings.objects.get_or_create(user=member)
            if settings.allow_joins_leaves:
                Notification.objects.create(
                    user=member,
                    message=message,
                    notification_type="chat",
                    target_id=post.chatroom.id if post.chatroom else None,
                )

        return Response(
            {"message": "공고에 성공적으로 참여했습니다!"},
            status=status.HTTP_201_CREATED,
        )


# --- 2-2. 공고 이탈 (Leave) ---
class TaxiPostLeaveView(generics.CreateAPIView):
    serializer_class = ParticipantSerializer
    permission_classes = [permissions.IsAuthenticated]

    @transaction.atomic
    def create(self, request, *args, **kwargs):
        user = request.user
        post_id = self.kwargs.get("pk")

        try:
            post = TaxiPost.objects.get(id=post_id)
            participant = Participant.objects.get(post=post, user=user)
        except (TaxiPost.DoesNotExist, Participant.DoesNotExist):
            return Response(
                {"error": "참여 중인 공고가 아닙니다."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        # 1. 삭제 (이탈)
        participant.delete()

        # 2. 인원 업데이트
        post.current_members = post.participants.count()
        post.status = "OPEN"  # 한 명 나갔으니 다시 오픈
        post.save()

        # 3. 알림 전송
        members_to_notify = [
            p.user for p in post.participants.all()
        ]  # 이미 나는 나갔으니 제외됨
        message = f"[{user.username}]님이 퇴장했습니다. ({post.current_members}/{post.max_members})"

        for member in members_to_notify:
            settings, _ = UserNotificationSettings.objects.get_or_create(user=member)
            if settings.allow_joins_leaves:
                Notification.objects.create(
                    user=member,
                    message=message,
                    notification_type="chat",
                    target_id=post.chatroom.id if post.chatroom else None,
                )

        return Response(
            {"message": "공고에서 이탈했습니다."}, status=status.HTTP_200_OK
        )


# --- 2-3. 정산 요청 (Payment Request) ---
class TaxiPostRequestPaymentView(generics.CreateAPIView):
    serializer_class = SettlementRequestSerializer
    permission_classes = [permissions.IsAuthenticated]

    @transaction.atomic
    def create(self, request, *args, **kwargs):
        user = request.user
        post_id = self.kwargs.get("pk")

        try:
            post = TaxiPost.objects.get(id=post_id)
        except TaxiPost.DoesNotExist:
            return Response(
                {"error": "공고가 없습니다."}, status=status.HTTP_404_NOT_FOUND
            )

        # 1. 방장 체크
        if post.author != user:
            return Response(
                {"error": "방장만 정산을 요청할 수 있습니다."},
                status=status.HTTP_403_FORBIDDEN,
            )

        # 2. 중복 요청 체크
        if hasattr(post, "settlement"):
            return Response(
                {"error": "이미 정산 요청을 보냈습니다."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        # 3. 총 금액 입력받기
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        total_amount = serializer.validated_data["total_amount"]

        # 4. 1/N 계산
        count = post.participants.count()
        if count == 0:
            return Response(
                {"error": "참여자가 없습니다."}, status=status.HTTP_400_BAD_REQUEST
            )
        amount_per_person = total_amount // count  # 정수 나눗셈

        # 5. 정산 데이터 생성
        settlement = Settlement.objects.create(
            post=post, total_amount=total_amount, amount_per_person=amount_per_person
        )

        # 6. 참여자별 납부 현황 생성 및 알림 전송
        participants = post.participants.all()
        message = f"정산 요청: 1인당 {amount_per_person}원 입금 부탁드립니다."

        for p in participants:
            # 납부 현황 생성
            SettlementParticipant.objects.create(settlement=settlement, user=p.user)

            # 방장 빼고 알림 보내기
            if p.user != user:
                settings, _ = UserNotificationSettings.objects.get_or_create(
                    user=p.user
                )
                if settings.allow_payment:
                    Notification.objects.create(
                        user=p.user,
                        message=message,
                        notification_type="payment",
                        target_id=post.chatroom.id if post.chatroom else None,
                    )

        return Response(
            {
                "message": f"총 {total_amount}원 (1인당 {amount_per_person}원) 정산 요청 완료!"
            },
            status=status.HTTP_201_CREATED,
        )


# --- 2-4. [추가] 내 정산 내역 조회 (Settlement List) ---
# (feature/settlements 브랜치에서 가져온 기능)
class SettlementListView(generics.ListAPIView):
    serializer_class = SettlementListSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        user = self.request.user

        # 내가 '참여'한 정산 내역만 가져오기 (SettlementParticipant 테이블 조회)
        # (내가 돈 낼 사람으로 등록된 건들)
        return SettlementParticipant.objects.filter(user=user)
