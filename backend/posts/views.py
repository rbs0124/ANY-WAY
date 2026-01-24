from django.contrib.auth import get_user_model
from django.db import transaction
from django.utils import timezone
from django_filters.rest_framework import DjangoFilterBackend
from rest_framework import generics, permissions, serializers, status
from rest_framework.response import Response
from rest_framework import serializers

from notifications.models import Notification
from posts.filters import PostFilter
from posts.models import (
    ChatRoom,
    Participant,
    Post,
    PostSettlement,
    PostSettlementParticipant,
)
from posts.serializers import (
    AutoChatroomPostCreateSerializer,
    ParticipantSerializer,
    PostSerializer,
    SettlementRequestSerializer,
)


# =========================================================
# 1. 공고 CRUD
# =========================================================


# --- 1-1. 공고 목록 조회 (List) ---
class PostListView(generics.ListAPIView):
    # serializer_class = PostListSerializer # Simple list
    serializer_class = PostSerializer  # Use detailed one or simple one? Let's use detailed as per Complex code
    filter_backends = [DjangoFilterBackend]
    filterset_class = PostFilter

    def get_queryset(self):
        # 모집 중 + 미래 시간인 것만 조회
        return Post.objects.filter(departure_time__gte=timezone.now()).order_by(
            "departure_time"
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
class PostCreateView(generics.CreateAPIView):
    queryset = Post.objects.all()
    serializer_class = AutoChatroomPostCreateSerializer  # Updated
    permission_classes = [permissions.IsAuthenticated]

    @transaction.atomic
    def perform_create(self, serializer):
        user = self.request.user
        chatroom = ChatRoom.objects.create(
            name=f"{serializer.validated_data.get('title')}의 채팅방"
        )
        post = serializer.save(author=user, chatroom=chatroom)
        Participant.objects.create(post=post, user=user)

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        try:
            serializer.is_valid(raise_exception=True)
            existing_open_post = Post.objects.filter(
                author=request.user, departure_time__gte=timezone.now()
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


# --- 1-3. 공고 상세/수정/삭제 ---
class PostDetailUpdateDeleteView(generics.RetrieveUpdateDestroyAPIView):
    queryset = Post.objects.all()
    # permission_classes = [permissions.IsAuthenticated, IsAuthorOrReadOnly]
    permission_classes = [permissions.IsAuthenticated]  # Simplify for now
    lookup_field = "pk"

    def get_serializer_class(self):
        if self.request.method == "GET":
            return PostSerializer
        return AutoChatroomPostCreateSerializer  # Updated

    def update(self, request, *args, **kwargs):
        response = super().update(request, *args, **kwargs)
        return Response(
            {"message": "공고가 수정되었습니다.", "data": response.data},
            status=status.HTTP_200_OK,
        )

    def destroy(self, request, *args, **kwargs):
        instance = self.get_object()
        if instance.departure_time < timezone.now():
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
class PostJoinView(generics.CreateAPIView):
    serializer_class = ParticipantSerializer
    permission_classes = [permissions.IsAuthenticated]

    @transaction.atomic
    def create(self, request, *args, **kwargs):
        user = request.user
        post_id = self.kwargs.get("pk")

        try:
            post = Post.objects.get(id=post_id)
        except Post.DoesNotExist:
            return Response(
                {"error": "공고를 찾을 수 없습니다."}, status=status.HTTP_404_NOT_FOUND
            )

        if Participant.objects.filter(post=post, user=user).exists():
            return Response(
                {"error": "이미 참여한 공고입니다."}, status=status.HTTP_400_BAD_REQUEST
            )

        if post.participants.count() >= post.max_participants:
            return Response(
                {"error": "정원이 마감되었습니다."}, status=status.HTTP_400_BAD_REQUEST
            )

        Participant.objects.create(post=post, user=user)

        # Update status if full
        current_members = post.participants.count()
        if current_members >= post.max_participants:
            post.status = "FULL"
        post.save()

        # Notify
        members_to_notify = [p.user for p in post.participants.all() if p.user != user]
        try:
            user_nick = user.nickname
        except:
            user_nick = user.email.split("@")[0]

        message = f"[{user_nick}]님이 합류했습니다. ({current_members}/{post.max_participants})"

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
class PostLeaveView(generics.CreateAPIView):
    serializer_class = ParticipantSerializer
    permission_classes = [permissions.IsAuthenticated]

    @transaction.atomic
    def create(self, request, *args, **kwargs):
        user = request.user
        post_id = self.kwargs.get("pk")

        try:
            post = Post.objects.get(id=post_id)
            participant = Participant.objects.get(post=post, user=user)
        except (Post.DoesNotExist, Participant.DoesNotExist):
            return Response(
                {"error": "참여 중인 공고가 아닙니다."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        participant.delete()

        current_members = post.participants.count()
        post.status = "OPEN"
        post.save()

        members_to_notify = [p.user for p in post.participants.all()]
        try:
            user_nick = user.nickname
        except:
            user_nick = user.email.split("@")[0]

        message = f"[{user_nick}]님이 퇴장했습니다. ({current_members}/{post.max_participants})"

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
class PostRequestPaymentView(generics.CreateAPIView):
    # This serializer is in posts/serializers.py (from develop_db)
    serializer_class = SettlementRequestSerializer
    permission_classes = [permissions.IsAuthenticated]

    @transaction.atomic
    def create(self, request, *args, **kwargs):
        user = user = request.user
        post_id = self.kwargs.get("pk")

        try:
            post = Post.objects.get(id=post_id)
        except Post.DoesNotExist:
            return Response(
                {"error": "공고가 없습니다."}, status=status.HTTP_404_NOT_FOUND
            )

        if post.author != user:
            return Response(
                {"error": "방장만 정산을 요청할 수 있습니다."},
                status=status.HTTP_403_FORBIDDEN,
            )

        if hasattr(post, "settlement"):
            return Response(
                {"error": "이미 정산 요청을 보냈습니다."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        total_amount = serializer.validated_data["total_amount"]

        count = post.participants.count()
        if count == 0:
            return Response(
                {"error": "참여자가 없습니다."}, status=status.HTTP_400_BAD_REQUEST
            )
        amount_per_person = total_amount // count

        settlement = PostSettlement.objects.create(
            post=post, total_amount=total_amount, amount_per_person=amount_per_person
        )
        
        # Create settlement participants
        for participant in post.participants.all():
            PostSettlementParticipant.objects.create(
                settlement=settlement,
                user=participant.user,
                has_paid=False
            )
        
        return Response(
            {"message": "정산 요청이 완료되었습니다."},
            status=status.HTTP_201_CREATED
        )

# --- 2-4. 정산 완료 (Payment Complete) ---
class PostPaymentCompleteView(generics.CreateAPIView):
    permission_classes = [permissions.IsAuthenticated]

    def create(self, request, *args, **kwargs):
        user = request.user
        settlement_id = self.kwargs.get("pk")
        
        try:
            settlement = PostSettlement.objects.get(id=settlement_id)
        except PostSettlement.DoesNotExist:
             return Response(
                {"error": "정산 정보를 찾을 수 없습니다."},
                status=status.HTTP_404_NOT_FOUND
            )

        try:
            participant = PostSettlementParticipant.objects.get(settlement=settlement, user=user)
        except PostSettlementParticipant.DoesNotExist:
             return Response(
                {"error": "참여자가 아닙니다."},
                status=status.HTTP_400_BAD_REQUEST
            )
            
        participant.has_paid = True
        participant.paid_at = timezone.now()
        participant.save()

        return Response(
            {"message": "송금 확인되었습니다."},
            status=status.HTTP_200_OK
        )
